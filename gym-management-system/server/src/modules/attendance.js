const express = require('express');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { z } = require('zod');
const { Member, Membership, Attendance, QRTokenUse } = require('./models');
const { authenticate, authorize } = require('../middleware/auth');
const { loadEnv } = require('../config/env');

function createAttendanceRouter() {
  const router = express.Router();

  router.post('/attendance/qr/issue', authenticate, authorize('member'), async (req, res, next) => {
    try {
      const member = await Member.findOne({ userId: req.auth.sub });
      if (!member) {
        res.status(404).json({ success: false, code: 'MEMBER_NOT_FOUND', message: 'Member not found.' });
        return;
      }
      const membership = await Membership.findOne({
        memberId: member._id,
        branchId: req.auth.branchId,
        status: 'active',
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      }).sort({ expiresAt: -1 });
      if (!membership) {
        res.status(403).json({ success: false, code: 'MEMBERSHIP_INACTIVE', message: 'There is no active membership.' });
        return;
      }
      if (membership.expiresAt && membership.expiresAt <= new Date()) {
        membership.status = 'expired';
        await membership.save();
        res.status(403).json({ success: false, code: 'MEMBERSHIP_EXPIRED', message: 'Membership has expired.' });
        return;
      }
      const env = loadEnv();
      const token = jwt.sign(
        { membershipId: String(membership._id), memberId: String(member._id), branchId: String(member.branchId), jti: randomUUID() },
        env.sessionSecret,
        { expiresIn: '5m', issuer: 'gym-management-api', audience: 'gym-attendance' },
      );
      res.json({ success: true, data: { token, expiresInSeconds: 300 } });
    } catch (error) {
      next(error);
    }
  });

  async function performCheckIn(req, res, next, payload) {
    try {
      const member = await Member.findById(payload.memberId);
      if (!member) {
        res.status(404).json({ success: false, code: 'MEMBER_NOT_FOUND', message: 'Member not found.' });
        return;
      }
      if (String(member.branchId) !== String(req.auth.branchId)) {
        res.status(403).json({ success: false, code: 'BRANCH_FORBIDDEN', message: 'Member belongs to another branch.' });
        return;
      }
      if (member.status !== 'active') {
        res.status(403).json({ success: false, code: 'MEMBER_BLOCKED', message: 'Member account is suspended or blocked.' });
        return;
      }
      const membership = await Membership.findById(payload.membershipId);
      if (!membership || membership.status !== 'active') {
        res.status(403).json({ success: false, code: 'MEMBERSHIP_INACTIVE', message: 'Membership is not active.' });
        return;
      }
      if (membership.expiresAt && membership.expiresAt <= new Date()) {
        membership.status = 'expired';
        await membership.save();
        res.status(403).json({ success: false, code: 'MEMBERSHIP_EXPIRED', message: 'Membership has expired.' });
        return;
      }
      const attendance = await Attendance.create({
        branchId: member.branchId,
        memberId: member._id,
        membershipId: membership._id,
        checkedInAt: new Date(),
        source: payload.source,
        recordedByUserId: req.auth.sub,
      });
      res.status(201).json({ success: true, data: attendance });
    } catch (error) {
      if (error.code === 11000) {
        res.status(409).json({ success: false, code: 'ALREADY_CHECKED_IN', message: 'Member already has an active check-in.' });
        return;
      }
      next(error);
    }
  }

  router.post('/attendance/check-in', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const input = z.object({
        memberId: z.string().length(24).optional(),
        memberNumber: z.string().trim().min(1).optional(),
        qrToken: z.string().optional(),
      }).refine((value) => value.memberId || value.memberNumber || value.qrToken, {
        message: 'A member identifier or QR token is required.',
      }).parse(req.body);

      if (input.qrToken) {
        const env = loadEnv();
        let qr;
        try {
          qr = jwt.verify(input.qrToken, env.sessionSecret, {
            issuer: 'gym-management-api',
            audience: 'gym-attendance',
          });
        } catch {
          res.status(401).json({ success: false, code: 'INVALID_QR', message: 'QR token is invalid or expired.' });
          return;
        }
        try {
          await QRTokenUse.create({ jti: qr.jti, expiresAt: new Date(qr.exp * 1000) });
        } catch (error) {
          if (error.code === 11000) {
            res.status(409).json({ success: false, code: 'QR_REPLAYED', message: 'This QR token has already been used.' });
            return;
          }
          throw error;
        }
        await performCheckIn(req, res, next, { ...qr, source: 'qr' });
        return;
      }

      let member = null;
      if (input.memberId) member = await Member.findById(input.memberId);
      if (input.memberNumber) member = await Member.findOne({ memberNumber: input.memberNumber });
      if (!member) {
        res.status(404).json({ success: false, code: 'MEMBER_NOT_FOUND', message: 'Member not found.' });
        return;
      }
      const membership = await Membership.findOne({
        memberId: member._id,
        branchId: req.auth.branchId,
        status: 'active',
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      }).sort({ expiresAt: -1 });
      if (!membership) {
        res.status(403).json({ success: false, code: 'MEMBERSHIP_INACTIVE', message: 'Membership is not active.' });
        return;
      }
      await performCheckIn(req, res, next, { memberId: String(member._id), membershipId: String(membership._id), source: 'manual' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The attendance request is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.post('/attendance/check-out', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const input = z.object({ attendanceId: z.string().length(24) }).parse(req.body);
      const attendance = await Attendance.findOneAndUpdate(
        { _id: input.attendanceId, branchId: req.auth.branchId, status: 'active' },
        { checkedOutAt: new Date(), status: 'completed' },
        { returnDocument: 'after' },
      );
      if (!attendance) {
        res.status(404).json({ success: false, code: 'ATTENDANCE_NOT_FOUND', message: 'Active attendance not found.' });
        return;
      }
      res.json({ success: true, data: attendance });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The attendance ID is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.get('/attendance', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const records = await Attendance.find({ branchId: req.auth.branchId }).populate('memberId').sort({ checkedInAt: -1 }).limit(200);
      res.json({ success: true, data: records });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createAttendanceRouter };
