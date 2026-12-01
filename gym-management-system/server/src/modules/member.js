const express = require('express');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const {
  Member, User, StaffProfile, Membership, Payment, Attendance, AuditLog, EmailToken,
} = require('./models');
const { authenticate, authorize } = require('../middleware/auth');
const { isEmailConfigured, sendAccountLink } = require('../services/email');
const { loadEnv } = require('../config/env');

function createInviteToken() {
  const token = crypto.randomBytes(32).toString('base64url');
  return { token, tokenHash: crypto.createHash('sha256').update(token).digest('hex') };
}

function createMemberRouter() {
  const router = express.Router();

  router.get('/members', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const query = {};
      if (typeof req.query.search === 'string' && req.query.search.trim()) {
        const search = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { firstName: new RegExp(search, 'i') },
          { lastName: new RegExp(search, 'i') },
          { memberNumber: new RegExp(search, 'i') },
        ];
      }
      query.branchId = req.auth.branchId;
      const members = await Member.find(query).populate('userId', 'emailNormalized accountStatus role').sort({ createdAt: -1 }).limit(500);
      res.json({ success: true, data: members });
    } catch (error) {
      next(error);
    }
  });

  router.post('/members/invitations', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const input = z.object({
        email: z.string().email(),
        firstName: z.string().trim().min(1).max(50),
        lastName: z.string().trim().min(1).max(50),
        phone: z.string().trim().max(30).optional(),
      }).parse(req.body);
      if (!isEmailConfigured()) {
        res.status(503).json({ success: false, code: 'EMAIL_NOT_CONFIGURED', message: 'Member invitations require configured email delivery.' });
        return;
      }
      const emailNormalized = input.email.toLowerCase();
      if (await User.exists({ emailNormalized })) {
        res.status(409).json({ success: false, code: 'EMAIL_EXISTS', message: 'An account already exists for this email.' });
        return;
      }
      const branchId = req.auth.branchId;
      const user = await User.create({
        emailNormalized,
        passwordHash: await bcrypt.hash(crypto.randomBytes(48).toString('hex'), 12),
        role: 'member',
        accountStatus: 'active',
        branchId,
      });
      const member = await Member.create({
        userId: user._id,
        memberNumber: `GM-${Date.now().toString().slice(-8)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        branchId,
      });
      const { token, tokenHash } = createInviteToken();
      await EmailToken.create({
        userId: user._id,
        tokenHash,
        purpose: 'account-invite',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
      const env = loadEnv();
      try {
        await sendAccountLink({
          to: emailNormalized,
          subject: 'Your gym member account invitation',
          text: `Accept this invitation and set your password within 24 hours: ${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`,
        });
      } catch (error) {
        await Promise.all([
          Member.deleteOne({ _id: member._id }),
          User.deleteOne({ _id: user._id }),
          EmailToken.deleteOne({ tokenHash }),
        ]);
        throw error;
      }
      await AuditLog.create({
        branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'member.invite',
        resourceType: 'member',
        resourceId: member._id,
      });
      res.status(202).json({ success: true, data: { memberNumber: member.memberNumber }, message: 'Member invitation sent.' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Member invitation data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.get('/members/me', authenticate, async (req, res, next) => {
    try {
      if (req.auth.role !== 'member') {
        res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Member access is required.' });
        return;
      }
      const member = await Member.findOne({ userId: req.auth.sub, branchId: req.auth.branchId });
      if (!member) {
        res.status(404).json({ success: false, code: 'MEMBER_NOT_FOUND', message: 'Member profile not found.' });
        return;
      }
      const [memberships, payments, attendance] = await Promise.all([
        Membership.find({ memberId: member._id }).sort({ createdAt: -1 }).limit(50),
        Payment.find({ memberId: member._id }).sort({ createdAt: -1 }).limit(50),
        Attendance.find({ memberId: member._id }).sort({ checkedInAt: -1 }).limit(50),
      ]);
      res.json({ success: true, data: { member, memberships, payments, attendance } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/members/:id', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (req, res, next) => {
    try {
      const member = await Member.findOne({ _id: req.params.id, branchId: req.auth.branchId }).populate('userId', 'emailNormalized accountStatus role');
      if (!member) {
        res.status(404).json({ success: false, code: 'MEMBER_NOT_FOUND', message: 'Member not found.' });
        return;
      }
      if (req.auth.role === 'trainer') {
        const staffProfile = await StaffProfile.findOne({ userId: req.auth.sub, branchId: req.auth.branchId });
        if (!staffProfile?.assignedMemberIds.some((id) => String(id) === String(member._id))) {
          res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Trainer is not assigned to this member.' });
          return;
        }
      }
      const memberships = await Membership.find({ memberId: member._id }).sort({ createdAt: -1 });
      const payments = req.auth.role === 'trainer'
        ? []
        : await Payment.find({ memberId: member._id, branchId: req.auth.branchId }).sort({ createdAt: -1 });
      const attendance = await Attendance.find({ memberId: member._id, branchId: req.auth.branchId }).sort({ checkedInAt: -1 }).limit(100);
      res.json({ success: true, data: { member, memberships, payments, attendance } });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/members/:id', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const input = z.object({
        firstName: z.string().trim().min(1).max(50).optional(),
        lastName: z.string().trim().min(1).max(50).optional(),
        phone: z.string().trim().max(30).optional(),
        status: z.enum(['active', 'suspended', 'blocked']).optional(),
        reason: z.string().trim().min(3).max(500).optional(),
      }).parse(req.body);
      const before = await Member.findOne({ _id: req.params.id, branchId: req.auth.branchId });
      if (!before) {
        res.status(404).json({ success: false, code: 'MEMBER_NOT_FOUND', message: 'Member not found.' });
        return;
      }
      const { reason, ...updates } = input;
      const member = await Member.findOneAndUpdate(
        { _id: req.params.id, branchId: req.auth.branchId },
        updates,
        { returnDocument: 'after', runValidators: true },
      );
      if (updates.status) {
        await User.findByIdAndUpdate(member.userId, { accountStatus: updates.status });
      }
      await AuditLog.create({
        branchId: member.branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'member.update',
        resourceType: 'member',
        resourceId: member._id,
        reason,
        before: before.toObject(),
        after: member.toObject(),
      });
      res.json({ success: true, data: member });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The member data is invalid.' });
        return;
      }
      next(error);
    }
  });

  return router;
}

module.exports = { createMemberRouter };
