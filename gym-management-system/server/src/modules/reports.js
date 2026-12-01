const express = require('express');
const { z } = require('zod');
const { Member, Membership, Payment, Attendance } = require('./models');
const { authenticate, authorize } = require('../middleware/auth');

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

function manilaStartOfDay(date) {
  const shifted = new Date(date.getTime() + MANILA_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - MANILA_OFFSET_MS);
}

function createReportRouter() {
  const router = express.Router();

  router.get('/reports/dashboard', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const now = new Date();
      const shifted = new Date(now.getTime() + MANILA_OFFSET_MS);
      const monthStart = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - MANILA_OFFSET_MS);
      const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      const todayStart = manilaStartOfDay(now);
      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const [members, active, expired, expiring, verifiedPayments, outstanding, attendanceToday] = await Promise.all([
        Member.countDocuments({ branchId: req.auth.branchId }),
        Membership.countDocuments({ branchId: req.auth.branchId, status: 'active', $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }),
        Membership.countDocuments({ branchId: req.auth.branchId, status: 'expired' }),
        Membership.countDocuments({ branchId: req.auth.branchId, status: 'active', expiresAt: { $gt: now, $lte: soon } }),
        Payment.aggregate([
          { $match: { branchId: req.auth.branchId, status: 'verified', verifiedAt: { $gte: monthStart } } },
          { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } },
        ]),
        Payment.countDocuments({ branchId: req.auth.branchId, status: 'pending' }),
        Attendance.countDocuments({ branchId: req.auth.branchId, checkedInAt: { $gte: todayStart } }),
      ]);
      const newMembers = await Member.countDocuments({ branchId: req.auth.branchId, createdAt: { $gte: weekStart } });

      res.json({
        success: true,
        data: {
          members,
          newMembers,
          activeMemberships: active,
          expiredMemberships: expired,
          expiringSoon: expiring,
          monthlyRevenueMinor: verifiedPayments[0]?.totalMinor || 0,
          outstandingPayments: outstanding,
          attendanceToday,
          currency: 'PHP',
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports/revenue', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const revenue = await Payment.aggregate([
        { $match: { branchId: req.auth.branchId, status: 'verified' } },
        { $set: { localDate: { $dateToParts: { date: '$verifiedAt', timezone: 'Asia/Manila' } } } },
        {
          $group: {
            _id: { year: '$localDate.year', month: '$localDate.month' },
            totalMinor: { $sum: '$amountMinor' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } },
        { $limit: 12 },
      ]);
      res.json({ success: true, data: revenue });
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports/attendance', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
    try {
      const input = z.object({
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
      }).parse(req.query);
      const range = {};
      if (input.from) range.$gte = new Date(input.from);
      if (input.to) range.$lte = new Date(input.to);
      const match = { branchId: req.auth.branchId };
      if (Object.keys(range).length) match.checkedInAt = range;
      const rows = await Attendance.aggregate([
        { $match: match },
        { $set: { localDate: { $dateToParts: { date: '$checkedInAt', timezone: 'Asia/Manila' } } } },
        {
          $group: {
            _id: { year: '$localDate.year', month: '$localDate.month', day: '$localDate.day' },
            visits: { $sum: 1 },
            uniqueMembers: { $addToSet: '$memberId' },
          },
        },
        { $project: { visits: 1, uniqueMembers: { $size: '$uniqueMembers' } } },
        { $sort: { '_id.year': -1, '_id.month': -1, '_id.day': -1 } },
        { $limit: 366 },
      ]);
      res.json({ success: true, data: rows });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Date filters must be ISO timestamps.' });
        return;
      }
      next(error);
    }
  });

  router.get('/reports/membership-sales', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const rows = await Membership.aggregate([
        { $match: { branchId: req.auth.branchId } },
        {
          $group: {
            _id: '$planSnapshot.name',
            count: { $sum: 1 },
            salesMinor: { $sum: '$planSnapshot.priceMinor' },
          },
        },
        { $sort: { salesMinor: -1 } },
      ]);
      res.json({ success: true, data: rows });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createReportRouter, manilaStartOfDay };
