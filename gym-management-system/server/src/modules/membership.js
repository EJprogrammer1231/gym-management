const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { MembershipPlan, Membership, Member, User, Payment, AuditLog } = require('./models');
const { authenticate, authorize } = require('../middleware/auth');
const { createOrRetrieveInvoice, isXenditConfigured } = require('../services/xendit');

const planSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(['daily', 'monthly', 'quarterly', 'annual', 'lifetime', 'custom']),
  priceMinor: z.number().int().positive(),
  durationDays: z.number().int().min(1).optional(),
  benefits: z.array(z.string()).default([]),
  restrictions: z.array(z.string()).default([]),
  renewalPolicy: z.enum(['manual', 'calendar']).default('manual'),
  isEnabled: z.boolean().default(true),
});

function getActiveMembership(memberId) {
  return Membership.findOne({
    memberId,
    status: 'active',
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  }).sort({ expiresAt: -1 });
}

function calculateValidity(plan, existing) {
  const now = new Date();
  if (plan.type === 'lifetime') {
    return { startsAt: now, expiresAt: null };
  }
  const start = existing?.status === 'active' && existing.expiresAt > now ? new Date(existing.expiresAt) : now;
  return { startsAt: now, expiresAt: new Date(start.getTime() + plan.durationDays * 24 * 60 * 60 * 1000) };
}

function createMembershipRouter() {
  const router = express.Router();

  router.get('/plans', async (req, res, next) => {
    try {
      const plans = await MembershipPlan.find({ branchId: req.auth?.branchId || { $exists: true }, isEnabled: true }).sort({ priceMinor: 1 });
      res.json({ success: true, data: plans });
    } catch (error) {
      next(error);
    }
  });

  router.post('/plans', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const input = planSchema.parse(req.body);
      if (input.type !== 'lifetime' && !input.durationDays) {
        res.status(400).json({ success: false, code: 'DURATION_REQUIRED', message: 'Duration is required.' });
        return;
      }
      const plan = await MembershipPlan.create({
        ...input,
        branchId: req.auth.branchId,
        currency: 'PHP',
      });
      await AuditLog.create({
        branchId: plan.branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'membership-plan.create',
        resourceType: 'membershipPlan',
        resourceId: plan._id,
        after: plan.toObject(),
      });
      res.status(201).json({ success: true, data: plan });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The plan data is invalid.', details: error.issues });
        return;
      }
      next(error);
    }
  });

  router.patch('/plans/:id', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const input = planSchema.partial().parse(req.body);
      const before = await MembershipPlan.findOne({ _id: req.params.id, branchId: req.auth.branchId });
      const plan = await MembershipPlan.findOneAndUpdate(
        { _id: req.params.id, branchId: req.auth.branchId },
        input,
        { returnDocument: 'after', runValidators: true },
      );
      if (!plan) {
        res.status(404).json({ success: false, code: 'PLAN_NOT_FOUND', message: 'Plan not found.' });
        return;
      }
      await AuditLog.create({
        branchId: plan.branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'membership-plan.update',
        resourceType: 'membershipPlan',
        resourceId: plan._id,
        before: before.toObject(),
        after: plan.toObject(),
      });
      res.json({ success: true, data: plan });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The plan data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.post('/memberships/purchases', authenticate, authorize('member'), async (req, res, next) => {
    try {
      const input = z.object({
        planId: z.string().length(24),
        idempotencyKey: z.string().min(8).max(100),
        paymentMethod: z.enum(['cash', 'xendit']).default('cash'),
      }).parse(req.body);
      if (input.paymentMethod === 'xendit' && !isXenditConfigured()) {
        res.status(503).json({
          success: false,
          code: 'ONLINE_PAYMENT_NOT_CONFIGURED',
          message: 'Xendit sandbox credentials and callback token are required for online checkout.',
        });
        return;
      }
      const member = await Member.findOne({ userId: req.auth.sub });
      const plan = await MembershipPlan.findOne({ _id: input.planId, branchId: req.auth.branchId, isEnabled: true });
      if (!member) {
        res.status(404).json({ success: false, code: 'MEMBER_NOT_FOUND', message: 'Member profile not found.' });
        return;
      }
      if (!plan) {
        res.status(404).json({ success: false, code: 'PLAN_NOT_FOUND', message: 'Plan not found or disabled.' });
        return;
      }
      const existingPayment = await Payment.findOne({ idempotencyKey: input.idempotencyKey });
      if (existingPayment) {
        const existingMembership = existingPayment.membershipId
          ? await Membership.findById(existingPayment.membershipId)
          : null;
        if (
          String(existingPayment.memberId) !== String(member._id)
          || String(existingPayment.branchId) !== String(member.branchId)
          || existingPayment.provider !== (input.paymentMethod === 'cash' ? 'cash' : 'xendit')
          || !existingMembership
          || String(existingMembership.planId) !== String(plan._id)
        ) {
          res.status(409).json({ success: false, code: 'IDEMPOTENCY_CONFLICT', message: 'This purchase request was already used.' });
          return;
        }
        if (existingPayment.status === 'pending' && input.paymentMethod === 'xendit') {
          const user = await User.findById(req.auth.sub).select('emailNormalized');
          if (!user) {
            res.status(404).json({ success: false, code: 'ACCOUNT_NOT_FOUND', message: 'Member account not found.' });
            return;
          }
          const checkout = await createOrRetrieveInvoice({
            paymentId: existingPayment._id,
            amountMinor: existingPayment.amountMinor,
            currency: existingPayment.currency,
            payerEmail: user.emailNormalized,
            description: `Gym membership: ${existingMembership.planSnapshot.name}`,
          });
          existingPayment.providerReference = checkout.providerReference;
          existingPayment.checkoutUrl = checkout.checkoutUrl;
          existingPayment.checkoutExpiresAt = checkout.checkoutExpiresAt;
          await existingPayment.save();
          res.status(200).json({
            success: true,
            reused: true,
            data: {
              membershipId: existingPayment.membershipId,
              paymentId: existingPayment._id,
              paymentStatus: existingPayment.status,
              checkoutUrl: existingPayment.checkoutUrl,
              checkoutExpiresAt: existingPayment.checkoutExpiresAt,
            },
          });
          return;
        }
        res.status(200).json({
          success: true,
          reused: true,
          data: { membershipId: existingPayment.membershipId, paymentId: existingPayment._id, paymentStatus: existingPayment.status },
        });
        return;
      }
      const existing = await getActiveMembership(member._id);
      const validity = calculateValidity(plan, existing);
      const session = await mongoose.startSession();
      let membership;
      let payment;
      let reused = false;
      try {
        await session.withTransaction(async () => {
          [membership] = await Membership.create([{
            branchId: member.branchId,
            memberId: member._id,
            planId: plan._id,
            planSnapshot: {
              name: plan.name,
              type: plan.type,
              priceMinor: plan.priceMinor,
              currency: plan.currency,
              durationDays: plan.durationDays,
              benefits: plan.benefits,
              restrictions: plan.restrictions,
            },
            status: 'pending',
            startsAt: validity.startsAt,
            expiresAt: validity.expiresAt,
          }], { session });
          [payment] = await Payment.create([{
            branchId: member.branchId,
            memberId: member._id,
            membershipId: membership._id,
            provider: input.paymentMethod === 'cash' ? 'cash' : 'xendit',
            paymentMethod: input.paymentMethod,
            amountMinor: plan.priceMinor,
            currency: plan.currency,
            status: 'pending',
            idempotencyKey: input.idempotencyKey,
          }], { session });
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        payment = await Payment.findOne({ idempotencyKey: input.idempotencyKey });
        membership = payment?.membershipId ? await Membership.findById(payment.membershipId) : null;
        if (
          !payment
          || !membership
          || String(payment.memberId) !== String(member._id)
          || String(payment.branchId) !== String(member.branchId)
          || payment.provider !== (input.paymentMethod === 'cash' ? 'cash' : 'xendit')
          || String(membership.planId) !== String(plan._id)
        ) {
          res.status(409).json({ success: false, code: 'IDEMPOTENCY_CONFLICT', message: 'This purchase request was already used.' });
          return;
        }
        reused = true;
      } finally {
        await session.endSession();
      }
      if (input.paymentMethod === 'xendit') {
        try {
          const user = await User.findById(req.auth.sub).select('emailNormalized');
          if (!user) {
            res.status(404).json({ success: false, code: 'ACCOUNT_NOT_FOUND', message: 'Member account not found.' });
            return;
          }
          const checkout = await createOrRetrieveInvoice({
            paymentId: payment._id,
            amountMinor: payment.amountMinor,
            currency: payment.currency,
            payerEmail: user.emailNormalized,
            description: `Gym membership: ${plan.name}`,
          });
          payment.providerReference = checkout.providerReference;
          payment.checkoutUrl = checkout.checkoutUrl;
          payment.checkoutExpiresAt = checkout.checkoutExpiresAt;
          await payment.save();
          res.status(reused ? 200 : 201).json({
            success: true,
            ...(reused ? { reused: true } : {}),
            data: {
              membershipId: membership._id,
              paymentId: payment._id,
              paymentStatus: payment.status,
              checkoutUrl: payment.checkoutUrl,
              checkoutExpiresAt: payment.checkoutExpiresAt,
              message: 'Continue to Xendit to complete your payment.',
            },
          });
          return;
        } catch (error) {
          if (error.code?.startsWith('XENDIT_')) {
            res.status(error.status || 502).json({
              success: false,
              code: error.code,
              message: error.message,
              data: { paymentId: payment._id, retryWithSameIdempotencyKey: true },
            });
            return;
          }
          next(error);
          return;
        }
      }
      res.status(reused ? 200 : 201).json({
        success: true,
        ...(reused ? { reused: true } : {}),
        data: {
          membershipId: membership._id,
          paymentId: payment._id,
          paymentStatus: payment.status,
          message: 'Pay at the gym reception to activate your membership.',
        },
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The purchase data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.get('/memberships', authenticate, async (req, res, next) => {
    try {
      let query = {};
      if (req.auth.role === 'member') {
        const member = await Member.findOne({ userId: req.auth.sub });
        if (!member) {
          res.json({ success: true, data: [] });
          return;
        }
        query.memberId = member._id;
      }
      query.branchId = req.auth.branchId;
      const memberships = await Membership.find(query).populate('planId').sort({ createdAt: -1 }).limit(100);
      res.json({ success: true, data: memberships });
    } catch (error) {
      next(error);
    }
  });

  router.post('/memberships/:id/suspend', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const input = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
      const membership = await Membership.findOne({ _id: req.params.id, branchId: req.auth.branchId });
      if (!membership) {
        res.status(404).json({ success: false, code: 'MEMBERSHIP_NOT_FOUND', message: 'Membership not found.' });
        return;
      }
      membership.status = 'suspended';
      membership.suspendedAt = new Date();
      await membership.save();
      await AuditLog.create({
        branchId: membership.branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'membership.suspend',
        resourceType: 'membership',
        resourceId: membership._id,
        reason: input.reason,
      });
      res.json({ success: true, data: membership });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'A reason is required.' });
        return;
      }
      next(error);
    }
  });

  return router;
}

module.exports = { createMembershipRouter, calculateValidity, getActiveMembership };
