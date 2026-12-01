const express = require('express');
const crypto = require('node:crypto');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { User, Member, StaffProfile, AuditLog, Branch, EmailToken, Session } = require('./models');
const { authenticate, authorize, createSession } = require('../middleware/auth');
const { isEmailConfigured, sendAccountLink } = require('../services/email');
const { loadEnv } = require('../config/env');

function createOneTimeToken() {
  const token = crypto.randomBytes(32).toString('base64url');
  return {
    token,
    tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
  };
}

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(72),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  phone: z.string().trim().max(30).optional(),
});

function memberNumber() {
  const stamp = Date.now().toString().slice(-8);
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `GM-${stamp}-${random}`;
}

function createAuthRouter() {
  const router = express.Router();
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, code: 'LOGIN_RATE_LIMIT', message: 'Too many sign-in attempts. Try again later.' },
  });
  const registrationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });

  router.get('/csrf', (req, res) => {
    res.json({ success: true });
  });

  router.post('/register', registrationLimiter, async (req, res, next) => {
    try {
      const input = registerSchema.parse(req.body);
      if (!isEmailConfigured()) {
        res.status(503).json({ success: false, code: 'EMAIL_NOT_CONFIGURED', message: 'Email verification is unavailable until SMTP is configured.' });
        return;
      }
      const emailNormalized = input.email.trim().toLowerCase();
      if (await User.findOne({ emailNormalized })) {
        res.status(409).json({ success: false, code: 'EMAIL_EXISTS', message: 'An account already exists for this email.' });
        return;
      }
      const passwordHash = await bcrypt.hash(input.password, 12);
      const branch = await Branch.findOne({ status: 'active' }).sort({ createdAt: 1 });
      if (!branch) {
        res.status(503).json({ success: false, code: 'BRANCH_NOT_CONFIGURED', message: 'The gym branch is not configured.' });
        return;
      }
      const { token, tokenHash } = createOneTimeToken();
      const session = await mongoose.startSession();
      let user;
      let member;
      try {
        await session.withTransaction(async () => {
          [user] = await User.create([{
            emailNormalized,
            passwordHash,
            role: 'member',
            accountStatus: 'active',
            branchId: branch._id,
          }], { session });
          [member] = await Member.create([{
            userId: user._id,
            memberNumber: memberNumber(),
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone,
            branchId: branch._id,
          }], { session });
          await EmailToken.create([{
            userId: user._id,
            tokenHash,
            purpose: 'verify-email',
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          }], { session });
          await AuditLog.create([{
            branchId: user.branchId,
            actorUserId: user._id,
            actorRole: 'member',
            action: 'member.register',
            resourceType: 'member',
            resourceId: member._id,
            after: { memberNumber: member.memberNumber },
          }], { session });
        });
      } finally {
        await session.endSession();
      }
      const env = loadEnv();
      try {
        await sendAccountLink({
          to: emailNormalized,
          subject: 'Verify your gym account',
          text: `Verify your account within 30 minutes: ${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`,
        });
      } catch (error) {
        next(error);
        return;
      }
      res.status(201).json({ success: true, data: { id: member._id, memberNumber: member.memberNumber, verificationRequired: true } });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The registration data is invalid.', details: error.issues });
        return;
      }
      next(error);
    }
  });

  router.post('/login', loginLimiter, async (req, res, next) => {
    try {
      const input = z.object({ email: z.string().email(), password: z.string().min(1).max(72) }).parse(req.body);
      const user = await User.findOne({ emailNormalized: input.email.toLowerCase() });
      if (!user || !await bcrypt.compare(input.password, user.passwordHash)) {
        res.status(401).json({ success: false, code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' });
        return;
      }
      if (!user.emailVerifiedAt) {
        res.status(403).json({ success: false, code: 'EMAIL_UNVERIFIED', message: 'Verify your email before signing in.' });
        return;
      }
      if (user.accountStatus !== 'active') {
        res.status(403).json({ success: false, code: 'ACCOUNT_BLOCKED', message: 'This account is not active.' });
        return;
      }
      const session = await createSession(user);
      res.cookie('gym_session', session.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 8 * 60 * 60 * 1000,
        path: '/',
      });
      res.cookie('gym_csrf', crypto.randomBytes(32).toString('hex'), {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 8 * 60 * 60 * 1000,
        path: '/',
      });
      res.json({ success: true, data: { role: user.role, id: String(user._id) } });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The login data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.post('/logout', authenticate, async (req, res, next) => {
    try {
      await Session.deleteOne({ _id: req.sessionId });
      res.clearCookie('gym_session', { path: '/' });
      res.clearCookie('gym_csrf', { path: '/' });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  });

  router.post('/verify-email', async (req, res, next) => {
    try {
      const input = z.object({ token: z.string().min(20).max(200) }).parse(req.body);
      const tokenHash = crypto.createHash('sha256').update(input.token).digest('hex');
      const record = await EmailToken.findOne({
        tokenHash,
        purpose: { $in: ['verify-email', 'account-invite'] },
        expiresAt: { $gt: new Date() },
      });
      if (!record) {
        res.status(400).json({ success: false, code: 'INVALID_TOKEN', message: 'Verification link is invalid or expired.' });
        return;
      }
      const updates = { emailVerifiedAt: new Date() };
      if (record.purpose === 'account-invite') {
        const password = req.body.password;
        const parsedPassword = z.string().min(12).max(72).safeParse(password);
        if (!parsedPassword.success) {
          res.status(400).json({ success: false, code: 'PASSWORD_REQUIRED', message: 'Set a password with at least 12 characters to accept the invitation.' });
          return;
        }
        updates.passwordHash = await bcrypt.hash(parsedPassword.data, 12);
      }
      await EmailToken.deleteOne({ _id: record._id });
      await User.findByIdAndUpdate(record.userId, updates);
      res.json({ success: true, message: record.purpose === 'account-invite' ? 'Account activated. You can sign in.' : 'Email verified. You can now sign in.' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Verification token is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.get('/staff', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
    try {
      const staff = await User.find({
        branchId: req.auth.branchId,
        role: { $in: ['owner', 'manager', 'receptionist', 'trainer'] },
      }).select('-passwordHash').sort({ createdAt: -1 });
      res.json({ success: true, data: staff });
    } catch (error) {
      next(error);
    }
  });

  router.post('/staff/invitations', authenticate, authorize('owner'), async (req, res, next) => {
    try {
      const input = z.object({
        email: z.string().email(),
        role: z.enum(['manager', 'receptionist', 'trainer']),
        displayName: z.string().trim().min(2).max(100),
        phone: z.string().trim().max(30).optional(),
      }).parse(req.body);
      if (!isEmailConfigured()) {
        res.status(503).json({ success: false, code: 'EMAIL_NOT_CONFIGURED', message: 'Staff invitations require configured email delivery.' });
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
        role: input.role,
        accountStatus: 'active',
        branchId,
      });
      await StaffProfile.create({
        userId: user._id,
        branchId,
        displayName: input.displayName,
        phone: input.phone,
      });
      const { token, tokenHash } = createOneTimeToken();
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
          subject: 'Your gym staff account invitation',
          text: `Accept this invitation and set your password within 24 hours: ${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`,
        });
      } catch (error) {
        await Promise.all([
          User.deleteOne({ _id: user._id }),
          StaffProfile.deleteOne({ userId: user._id }),
          EmailToken.deleteOne({ tokenHash }),
        ]);
        throw error;
      }
      await AuditLog.create({
        branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'staff.invite',
        resourceType: 'user',
        resourceId: user._id,
        after: { role: user.role },
      });
      res.status(202).json({ success: true, message: 'Staff invitation sent.' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Staff invitation data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.post('/verification/resend', async (req, res, next) => {
    try {
      const input = z.object({ email: z.string().email() }).parse(req.body);
      if (!isEmailConfigured()) {
        res.status(503).json({ success: false, code: 'EMAIL_NOT_CONFIGURED', message: 'Email delivery is unavailable.' });
        return;
      }
      const user = await User.findOne({ emailNormalized: input.email.toLowerCase(), role: 'member', emailVerifiedAt: null });
      if (user) {
        const { token, tokenHash } = createOneTimeToken();
        await EmailToken.deleteMany({ userId: user._id, purpose: 'verify-email' });
        await EmailToken.create({
          userId: user._id,
          tokenHash,
          purpose: 'verify-email',
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        });
        const env = loadEnv();
        await sendAccountLink({
          to: user.emailNormalized,
          subject: 'Verify your gym account',
          text: `Verify your account within 30 minutes: ${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`,
        });
      }
      res.json({ success: true, message: 'If the account needs verification, a link has been sent.' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Email address is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.post('/password/forgot', async (req, res, next) => {
    try {
      const input = z.object({ email: z.string().email() }).parse(req.body);
      if (!isEmailConfigured()) {
        res.status(503).json({ success: false, code: 'EMAIL_NOT_CONFIGURED', message: 'Password recovery is unavailable until email delivery is configured.' });
        return;
      }
      const user = await User.findOne({ emailNormalized: input.email.toLowerCase(), accountStatus: 'active' });
      if (user) {
        const { token, tokenHash } = createOneTimeToken();
        await EmailToken.deleteMany({ userId: user._id, purpose: 'reset-password' });
        await EmailToken.create({
          userId: user._id,
          tokenHash,
          purpose: 'reset-password',
          expiresAt: new Date(Date.now() + 20 * 60 * 1000),
        });
        const env = loadEnv();
        await sendAccountLink({
          to: user.emailNormalized,
          subject: 'Reset your gym account password',
          text: `Reset your password within 20 minutes: ${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`,
        });
      }
      res.json({ success: true, message: 'If the account exists, password reset instructions have been sent.' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Email address is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.post('/password/reset', async (req, res, next) => {
    try {
      const input = z.object({ token: z.string().min(20).max(200), password: z.string().min(12).max(72) }).parse(req.body);
      const tokenHash = crypto.createHash('sha256').update(input.token).digest('hex');
      const record = await EmailToken.findOne({
        tokenHash,
        purpose: 'reset-password',
        expiresAt: { $gt: new Date() },
      });
      if (!record) {
        res.status(400).json({ success: false, code: 'INVALID_TOKEN', message: 'Password reset link is invalid or expired.' });
        return;
      }
      const passwordHash = await bcrypt.hash(input.password, 12);
      await User.findByIdAndUpdate(record.userId, { passwordHash });
      await Promise.all([
        EmailToken.deleteMany({ userId: record.userId }),
        Session.deleteMany({ userId: record.userId }),
      ]);
      res.json({ success: true, message: 'Password reset. Sign in with your new password.' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Password reset data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.post('/password/change', authenticate, async (req, res, next) => {
    try {
      const input = z.object({
        currentPassword: z.string().min(1).max(72),
        password: z.string().min(12).max(72),
      }).parse(req.body);
      const user = await User.findById(req.auth.sub);
      if (!user || !await bcrypt.compare(input.currentPassword, user.passwordHash)) {
        res.status(400).json({ success: false, code: 'INVALID_PASSWORD', message: 'Current password is incorrect.' });
        return;
      }
      user.passwordHash = await bcrypt.hash(input.password, 12);
      await user.save();
      await Session.deleteMany({ userId: user._id, _id: { $ne: req.sessionId } });
      res.json({ success: true, message: 'Password changed successfully.' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Password change data is invalid.' });
        return;
      }
      next(error);
    }
  });

  router.get('/me', authenticate, async (req, res, next) => {
    try {
      const user = await User.findById(req.auth.sub).select('-passwordHash');
      if (!user) {
        res.status(404).json({ success: false, code: 'USER_NOT_FOUND', message: 'User not found.' });
        return;
      }
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/staff/:id/role', authenticate, authorize('owner'), async (req, res, next) => {
    try {
      const input = z.object({ role: z.enum(['owner', 'manager', 'receptionist', 'trainer']) }).parse(req.body);
      if (req.params.id === req.auth.sub) {
        res.status(409).json({ success: false, code: 'CANNOT_CHANGE_OWN_ROLE', message: 'You cannot change your own role.' });
        return;
      }
      const before = await User.findOne({ _id: req.params.id, branchId: req.auth.branchId }).select('role branchId');
      if (!before) {
        res.status(404).json({ success: false, code: 'USER_NOT_FOUND', message: 'User not found.' });
        return;
      }
      if (before.role === 'owner' && input.role !== 'owner' && await User.countDocuments({ role: 'owner', branchId: req.auth.branchId }) < 2) {
        res.status(409).json({ success: false, code: 'LAST_OWNER', message: 'The last owner cannot be demoted.' });
        return;
      }
      const user = await User.findOneAndUpdate(
        { _id: req.params.id, branchId: req.auth.branchId },
        { role: input.role },
        { returnDocument: 'after' },
      ).select('-passwordHash');
      if (!user) {
        res.status(404).json({ success: false, code: 'USER_NOT_FOUND', message: 'User not found.' });
        return;
      }
      await AuditLog.create({
        branchId: user.branchId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'staff.role.update',
        resourceType: 'user',
        resourceId: user._id,
        before: { role: before?.role },
        after: { role: user.role },
        requestId: req.requestId,
      });
      res.json({ success: true, data: user });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'The role is invalid.' });
        return;
      }
      next(error);
    }
  });

  return router;
}

module.exports = { createAuthRouter };
