const express = require('express');
const { z } = require('zod');
const { Announcement, Notification, User, AuditLog } = require('./models');
const { authenticate, authorize } = require('../middleware/auth');

function createCommunicationRouter() {
  const router = express.Router();

  router.get('/announcements', authenticate, async (req, res, next) => {
    try {
      const announcements = await Announcement.find({
        branchId: req.auth.branchId,
        active: true,
        startsAt: { $lte: new Date() },
        $or: [{ endsAt: null }, { endsAt: { $gt: new Date() } }],
      }).sort({ startsAt: -1 }).limit(50);
      res.json({ success: true, data: announcements });
    } catch (error) {
      next(error);
    }
  });

  router.post('/announcements', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const input = z.object({
        title: z.string().trim().min(3).max(120),
        body: z.string().trim().min(3).max(4000),
        endsAt: z.string().datetime().optional(),
      }).parse(req.body);
      const announcement = await Announcement.create({
        branchId: req.auth.branchId,
        title: input.title,
        body: input.body,
        endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
        createdByUserId: req.auth.sub,
      });
      const recipients = await User.find({ branchId: req.auth.branchId, accountStatus: 'active' }).select('_id');
      await Notification.insertMany(recipients.map((user) => ({
        userId: user._id,
        branchId: req.auth.branchId,
        type: 'announcement',
        title: announcement.title,
        body: announcement.body,
        dedupeKey: `announcement:${announcement._id}`,
      })), { ordered: false });
      await AuditLog.create({
        branchId: req.auth.branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'announcement.create',
        resourceType: 'announcement',
        resourceId: announcement._id,
      });
      res.status(201).json({ success: true, data: announcement });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Announcement data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.get('/notifications', authenticate, async (req, res, next) => {
    try {
      const notifications = await Notification.find({ userId: req.auth.sub }).sort({ createdAt: -1 }).limit(100);
      res.json({ success: true, data: notifications });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/notifications/:id/read', authenticate, async (req, res, next) => {
    try {
      const notification = await Notification.findOneAndUpdate(
        { _id: req.params.id, userId: req.auth.sub },
        { readAt: new Date() },
        { returnDocument: 'after' },
      );
      if (!notification) {
        res.status(404).json({ success: false, code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found.' });
        return;
      }
      res.json({ success: true, data: notification });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createCommunicationRouter };
