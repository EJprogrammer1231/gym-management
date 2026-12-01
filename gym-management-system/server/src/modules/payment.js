const express = require('express');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { z } = require('zod');
const {
  Payment, Membership, Member, AuditLog, Receipt, Refund, PaymentEvent,
} = require('./models');
const { authenticate, authorize } = require('../middleware/auth');
const { callbackTokenMatches } = require('../services/xendit');

async function ensureReceipt(payment, session, issuedAt = new Date()) {
  await Receipt.updateOne(
    { paymentId: payment._id },
    {
      $setOnInsert: {
        paymentId: payment._id,
        receiptNumber: `GMR-${payment._id.toString().slice(-10).toUpperCase()}`,
        branchId: payment.branchId,
        memberId: payment.memberId,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        issuedAt,
      },
    },
    { upsert: true, session },
  );
}

async function activateMembershipForPayment({
  payment, membership, actorUserId, actorRole, session, action, reason,
}) {
  if (['cancelled', 'suspended'].includes(membership.status)) {
    throw Object.assign(new Error('Membership cannot be activated in its current state.'), {
      status: 409,
      code: 'MEMBERSHIP_NOT_PAYABLE',
    });
  }
  const now = new Date();
  const current = await Membership.findOne({
    memberId: membership.memberId,
    branchId: membership.branchId,
    status: 'active',
    _id: { $ne: membership._id },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  }).sort({ expiresAt: -1 }).session(session);
  const startsAt = current?.expiresAt ? new Date(current.expiresAt) : now;
  const expiresAt = membership.planSnapshot.type === 'lifetime'
    ? null
    : new Date(startsAt.getTime() + membership.planSnapshot.durationDays * 86400000);
  membership.status = 'active';
  membership.startsAt = startsAt;
  membership.expiresAt = expiresAt;
  membership.activatedAt = now;
  await membership.save({ session });

  await ensureReceipt(payment, session, now);
  await AuditLog.create([{
    branchId: membership.branchId,
    actorUserId,
    actorRole,
    action,
    resourceType: 'payment',
    resourceId: payment._id,
    ...(reason ? { reason } : {}),
    after: { paymentStatus: 'verified', membershipStatus: 'active' },
  }], { session });
}

function createPaymentRouter() {
  const router = express.Router();

  router.post('/webhooks/payments/xendit', async (req, res, next) => {
    const callbackToken = process.env.XENDIT_CALLBACK_TOKEN;
    if (!callbackToken) {
      res.status(503).json({ success: false, code: 'XENDIT_WEBHOOK_NOT_CONFIGURED' });
      return;
    }
    if (!callbackTokenMatches(req.get('x-callback-token'), callbackToken)) {
      res.status(401).json({ success: false, code: 'INVALID_WEBHOOK_TOKEN' });
      return;
    }

    const parsed = z.object({
      id: z.string().min(1).max(200),
      external_id: z.string().regex(/^[a-f\d]{24}$/i),
      status: z.enum(['PAID', 'PENDING', 'FAILED', 'EXPIRED']),
      amount: z.number().positive(),
      currency: z.string().length(3),
      payment_id: z.string().max(200).nullish(),
      paid_at: z.string().max(100).nullish(),
    }).passthrough().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, code: 'INVALID_WEBHOOK_PAYLOAD' });
      return;
    }

    const invoice = parsed.data;
    const eventId = crypto
      .createHash('sha256')
      .update(`${invoice.id}|${invoice.status}|${invoice.payment_id || ''}|${invoice.amount}|${invoice.currency.toUpperCase()}`)
      .digest('hex');
    const payloadHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(invoice))
      .digest('hex');
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (await PaymentEvent.exists({ provider: 'xendit', eventId }).session(session)) return;
        const [event] = await PaymentEvent.create([{
          provider: 'xendit',
          eventId,
          payloadHash,
          status: 'received',
        }], { session });
        const payment = await Payment.findOne({
          _id: invoice.external_id,
          provider: 'xendit',
        }).session(session);
        const now = new Date();
        if (
          !payment
          || Math.round(invoice.amount * 100) !== payment.amountMinor
          || payment.currency.toUpperCase() !== invoice.currency.toUpperCase()
          || (payment.providerReference && payment.providerReference !== invoice.id)
        ) {
          event.status = 'rejected';
          event.processedAt = now;
          await event.save({ session });
          return;
        }

        if (invoice.status === 'PENDING') {
          if (!payment.providerReference) {
            payment.providerReference = invoice.id;
            await payment.save({ session });
          }
          event.status = 'processed';
          event.paymentId = payment._id;
          event.processedAt = now;
          await event.save({ session });
          return;
        }

        if (invoice.status === 'EXPIRED' || invoice.status === 'FAILED') {
          if (payment.status === 'pending') {
            payment.status = invoice.status === 'EXPIRED' ? 'cancelled' : 'failed';
            payment.providerReference = invoice.id;
            await payment.save({ session });
            await Membership.updateOne(
              { _id: payment.membershipId, branchId: payment.branchId, status: 'pending' },
              { status: 'cancelled', endedAt: now },
              { session },
            );
            const member = await Member.findById(payment.memberId).session(session);
            if (member) {
              await AuditLog.create([{
                branchId: payment.branchId,
                actorUserId: member.userId,
                actorRole: 'system',
                action: invoice.status === 'EXPIRED' ? 'payment.xendit.expire' : 'payment.xendit.fail',
                resourceType: 'payment',
                resourceId: payment._id,
                after: { paymentStatus: payment.status },
              }], { session });
            }
          }
          event.status = 'processed';
          event.paymentId = payment._id;
          event.processedAt = now;
          await event.save({ session });
          return;
        }

        if (payment.status === 'verified') {
          event.status = 'processed';
          event.paymentId = payment._id;
          event.processedAt = now;
          await event.save({ session });
          return;
        }
        if (payment.status !== 'pending') {
          event.status = 'rejected';
          event.paymentId = payment._id;
          event.processedAt = now;
          await event.save({ session });
          return;
        }
        const membership = await Membership.findOne({
          _id: payment.membershipId,
          branchId: payment.branchId,
          memberId: payment.memberId,
          status: { $in: ['pending', 'suspended'] },
        }).session(session);
        const member = membership ? await Member.findById(payment.memberId).session(session) : null;
        if (!membership || !member) {
          event.status = 'rejected';
          event.paymentId = payment._id;
          event.processedAt = now;
          await event.save({ session });
          return;
        }

        payment.status = 'verified';
        payment.providerReference = invoice.id;
        payment.providerPaymentReference = invoice.payment_id || undefined;
        const paidAt = invoice.paid_at ? new Date(invoice.paid_at) : now;
        payment.verifiedAt = Number.isNaN(paidAt.getTime()) ? now : paidAt;
        await payment.save({ session });
        if (membership.status === 'suspended') {
          await ensureReceipt(payment, session, now);
          await AuditLog.create([{
            branchId: payment.branchId,
            actorUserId: member.userId,
            actorRole: 'system',
            action: 'payment.xendit.verify-membership-suspended',
            resourceType: 'payment',
            resourceId: payment._id,
            after: { paymentStatus: 'verified', membershipStatus: 'suspended' },
          }], { session });
        } else {
          await activateMembershipForPayment({
            payment,
            membership,
            actorUserId: member.userId,
            actorRole: 'system',
            session,
            action: 'payment.xendit.verify',
          });
        }
        event.status = 'processed';
        event.paymentId = payment._id;
        event.processedAt = now;
        await event.save({ session });
      });
      res.status(200).json({ success: true });
    } catch (error) {
      if (error.code === 11000) {
        res.status(200).json({ success: true, duplicate: true });
        return;
      }
      next(error);
    } finally {
      await session.endSession();
    }
  });

  router.post('/payments/cash', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const input = z.object({
        membershipId: z.string().length(24),
        amountMinor: z.number().int().min(1),
        idempotencyKey: z.string().min(8).max(100),
        reason: z.string().trim().min(3).max(500),
      }).parse(req.body);

      let existing = await Payment.findOne({ idempotencyKey: input.idempotencyKey });
      if (existing && (
        String(existing.membershipId) !== input.membershipId
        || String(existing.branchId) !== String(req.auth.branchId)
        || existing.amountMinor !== input.amountMinor
        || existing.paymentMethod !== 'cash'
      )) {
        res.status(409).json({ success: false, code: 'IDEMPOTENCY_CONFLICT', message: 'This payment request cannot be reused.' });
        return;
      }
      if (existing?.status === 'verified') {
        res.status(200).json({ success: true, data: existing, reused: true });
        return;
      }

      const membership = await Membership.findOne({ _id: input.membershipId, branchId: req.auth.branchId });
      if (!membership) {
        res.status(404).json({ success: false, code: 'MEMBERSHIP_NOT_FOUND', message: 'Membership not found.' });
        return;
      }
      if (membership.status === 'cancelled') {
        res.status(409).json({ success: false, code: 'MEMBERSHIP_CANCELLED', message: 'Cancelled memberships cannot be paid.' });
        return;
      }
      if (input.amountMinor !== membership.planSnapshot.priceMinor) {
        res.status(400).json({ success: false, code: 'AMOUNT_MISMATCH', message: 'The payment amount does not match the plan price.' });
        return;
      }
      if (existing && (existing.status !== 'pending' || String(existing.membershipId) !== String(membership._id))) {
        res.status(409).json({ success: false, code: 'IDEMPOTENCY_CONFLICT', message: 'This payment request cannot be reused.' });
        return;
      }

      const session = await mongoose.startSession();
      let payment;
      try {
        await session.withTransaction(async () => {
          if (existing) {
            payment = await Payment.findOneAndUpdate(
              { _id: existing._id, status: 'pending' },
              { status: 'verified', verifiedAt: new Date(), receivedByUserId: req.auth.sub },
              { session, returnDocument: 'after' },
            );
            if (!payment) throw Object.assign(new Error('Payment was already processed'), { status: 409, code: 'PAYMENT_ALREADY_PROCESSED' });
          } else {
            [payment] = await Payment.create([{
              branchId: membership.branchId,
              memberId: membership.memberId,
              membershipId: membership._id,
              provider: 'cash',
              paymentMethod: 'cash',
              amountMinor: input.amountMinor,
              currency: membership.planSnapshot.currency || 'PHP',
              status: 'verified',
              idempotencyKey: input.idempotencyKey,
              verifiedAt: new Date(),
              receivedByUserId: req.auth.sub,
            }], { session });
          }

          if (membership.status === 'cancelled' || membership.status === 'suspended') {
            throw Object.assign(new Error('Membership cannot be activated in its current state'), { status: 409, code: 'MEMBERSHIP_NOT_PAYABLE' });
          }
          await activateMembershipForPayment({
            payment,
            membership,
            actorUserId: req.auth.sub,
            actorRole: req.auth.role,
            session,
            action: 'payment.cash.verify',
            reason: input.reason,
          });
        });
      } finally {
        await session.endSession();
      }
      res.status(201).json({ success: true, data: { payment, membership } });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The payment data is invalid.', details: error.issues });
        return;
      }
      next(error);
    }
  });

  router.get('/payments', authenticate, async (req, res, next) => {
    try {
      let query = { branchId: req.auth.branchId };
      if (req.auth.role === 'member') {
        const member = await Member.findOne({ userId: req.auth.sub });
        if (!member) {
          res.json({ success: true, data: [] });
          return;
        }
        query.memberId = member._id;
      } else if (!['owner', 'manager', 'receptionist'].includes(req.auth.role)) {
        res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Payment records are not available to this role.' });
        return;
      }
      const payments = await Payment.find(query).sort({ createdAt: -1 }).limit(200);
      res.json({ success: true, data: payments });
    } catch (error) {
      next(error);
    }
  });

  router.post('/payments/:id/refunds', authenticate, authorize('owner'), async (req, res, next) => {
    try {
      const input = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
      const session = await mongoose.startSession();
      let refund;
      try {
        await session.withTransaction(async () => {
          const existingPayment = await Payment.findOne({
            _id: req.params.id,
            branchId: req.auth.branchId,
          }).session(session);
          if (!existingPayment) {
            throw Object.assign(new Error('Payment not found.'), { status: 404, code: 'PAYMENT_NOT_FOUND' });
          }
          if (existingPayment.provider === 'xendit') {
            throw Object.assign(new Error('Xendit refunds are disabled until provider refunds can be reconciled.'), {
              status: 409,
              code: 'XENDIT_REFUND_NOT_AUTOMATED',
            });
          }
          const payment = await Payment.findOneAndUpdate(
            { _id: existingPayment._id, branchId: req.auth.branchId, status: 'verified' },
            { status: 'refund_pending' },
            { session, returnDocument: 'after' },
          );
          if (!payment) {
            const exists = await Payment.exists({ _id: req.params.id, branchId: req.auth.branchId }).session(session);
            throw Object.assign(new Error(exists ? 'Payment is not refundable.' : 'Payment not found.'), {
              status: exists ? 409 : 404,
              code: exists ? 'PAYMENT_NOT_REFUNDABLE' : 'PAYMENT_NOT_FOUND',
            });
          }
          [refund] = await Refund.create([{
            paymentId: payment._id,
            branchId: payment.branchId,
            amountMinor: payment.amountMinor,
            reason: input.reason,
            status: 'requested',
            requestedByUserId: req.auth.sub,
          }], { session });
          await AuditLog.create([{
            branchId: payment.branchId,
            actorUserId: req.auth.sub,
            actorRole: req.auth.role,
            action: 'payment.refund.request',
            resourceType: 'refund',
            resourceId: refund._id,
            reason: input.reason,
          }], { session });
        });
      } finally {
        await session.endSession();
      }
      res.status(202).json({ success: true, data: refund });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'A refund reason is required.' });
        return;
      }
      next(error);
    }
  });

  router.get('/payments/:id/receipt', authenticate, async (req, res, next) => {
    try {
      if (!['owner', 'manager', 'receptionist', 'member'].includes(req.auth.role)) {
        res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Receipts are not available to this role.' });
        return;
      }
      const payment = await Payment.findOne({ _id: req.params.id, branchId: req.auth.branchId });
      if (!payment) {
        res.status(404).json({ success: false, code: 'PAYMENT_NOT_FOUND', message: 'Payment not found.' });
        return;
      }
      if (req.auth.role === 'member') {
        const member = await Member.findOne({ userId: req.auth.sub });
        if (!member || String(payment.memberId) !== String(member._id)) {
          res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Receipt is not available.' });
          return;
        }
      }
      const receipt = await Receipt.findOne({ paymentId: payment._id });
      if (!receipt) {
        res.status(404).json({ success: false, code: 'RECEIPT_NOT_AVAILABLE', message: 'Receipt is issued after payment verification.' });
        return;
      }
      res.json({ success: true, data: receipt });
    } catch (error) {
      next(error);
    }
  });

  router.get('/refunds', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const refunds = await Refund.find({ branchId: req.auth.branchId }).populate('paymentId').sort({ createdAt: -1 });
      res.json({ success: true, data: refunds });
    } catch (error) {
      next(error);
    }
  });

  router.post('/refunds/:id/resolve', authenticate, authorize('owner'), async (req, res, next) => {
    try {
      const input = z.object({
        decision: z.enum(['issued', 'rejected']),
        reason: z.string().trim().min(3).max(500),
      }).parse(req.body);
      const session = await mongoose.startSession();
      let refund;
      try {
        await session.withTransaction(async () => {
          const pendingRefund = await Refund.findOne({
            _id: req.params.id,
            branchId: req.auth.branchId,
            status: 'requested',
          }).session(session);
          if (!pendingRefund) {
            throw Object.assign(new Error('Pending refund not found.'), { status: 404, code: 'REFUND_NOT_FOUND' });
          }
          const relatedPayment = await Payment.findById(pendingRefund.paymentId).session(session);
          if (input.decision === 'issued' && relatedPayment?.provider === 'xendit') {
            throw Object.assign(new Error('Xendit refunds must be completed in the Xendit dashboard; automatic gateway refunds are not configured.'), {
              status: 409,
              code: 'XENDIT_REFUND_NOT_AUTOMATED',
            });
          }
          refund = await Refund.findOneAndUpdate(
            { _id: req.params.id, branchId: req.auth.branchId, status: 'requested' },
            { status: input.decision, resolvedByUserId: req.auth.sub, resolvedAt: new Date() },
            { session, returnDocument: 'after' },
          );
          if (!refund) {
            throw Object.assign(new Error('Pending refund not found.'), { status: 404, code: 'REFUND_NOT_FOUND' });
          }
          const paymentStatus = input.decision === 'issued' ? 'refunded' : 'verified';
          const payment = await Payment.findOneAndUpdate(
            { _id: refund.paymentId, branchId: refund.branchId, status: 'refund_pending' },
            { status: paymentStatus },
            { session, returnDocument: 'after' },
          );
          if (!payment) {
            throw Object.assign(new Error('Payment is no longer awaiting this refund.'), { status: 409, code: 'PAYMENT_REFUND_STATE_CONFLICT' });
          }
          if (input.decision === 'issued' && payment.membershipId) {
            await Membership.findOneAndUpdate(
              { _id: payment.membershipId, branchId: payment.branchId, status: { $in: ['active', 'expired', 'suspended'] } },
              { status: 'cancelled', endedAt: new Date() },
              { session },
            );
          }
          await AuditLog.create([{
            branchId: refund.branchId,
            actorUserId: req.auth.sub,
            actorRole: req.auth.role,
            action: `refund.${input.decision}`,
            resourceType: 'refund',
            resourceId: refund._id,
            reason: input.reason,
          }], { session });
        });
      } finally {
        await session.endSession();
      }
      res.json({ success: true, data: refund });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Refund decision is invalid.' });
        return;
      }
      next(error);
    }
  });

  return router;
}

module.exports = { createPaymentRouter };
