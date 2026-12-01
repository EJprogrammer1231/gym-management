require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const {
  Branch, User, Member, StaffProfile, Session, EmailToken, AuditLog,
} = require('../modules/models');

async function createStaff() {
  const email = process.env.GYM_STAFF_EMAIL?.trim().toLowerCase();
  const password = process.env.GYM_STAFF_PASSWORD;
  const role = process.env.GYM_STAFF_ROLE;
  const displayName = process.env.GYM_STAFF_DISPLAY_NAME?.trim() || 'Gym Staff';
  const promoteMember = process.env.GYM_STAFF_PROMOTE_MEMBER === 'true';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set a valid GYM_STAFF_EMAIL for this one-time command.');
  }
  if (!password || password.length < 12 || password.length > 72) {
    throw new Error('Set GYM_STAFF_PASSWORD to 12-72 characters for this one-time command.');
  }
  if (!['manager', 'receptionist', 'trainer'].includes(role)) {
    throw new Error('Set GYM_STAFF_ROLE to manager, receptionist, or trainer.');
  }
  if (displayName.length < 2 || displayName.length > 100) {
    throw new Error('GYM_STAFF_DISPLAY_NAME must be 2-100 characters.');
  }

  const env = loadEnv();
  await mongoose.connect(env.mongoUri);
  const session = await mongoose.startSession();
  let action;
  try {
    await session.withTransaction(async () => {
      let user = await User.findOne({ emailNormalized: email }).session(session);
      let branch;
      const passwordHash = await bcrypt.hash(password, 12);
      if (user) {
        if (!promoteMember || user.role !== 'member') {
          throw new Error('An account already exists for this email; only an explicitly requested member-to-staff promotion is allowed.');
        }
        if (user.accountStatus !== 'active' || !await Member.exists({ userId: user._id }).session(session)) {
          throw new Error('The existing account is not an active member account and cannot be promoted.');
        }
        branch = await Branch.findOne({ _id: user.branchId, status: 'active' }).session(session);
        if (!branch) {
          throw new Error('The member account does not belong to an active gym branch.');
        }
        const now = new Date();
        user = await User.findOneAndUpdate(
          { _id: user._id, role: 'member', accountStatus: 'active' },
          { role, passwordHash, emailVerifiedAt: now },
          { session, returnDocument: 'after' },
        );
        if (!user) {
          throw new Error('The member account changed during promotion; no changes were applied.');
        }
        await Session.deleteMany({ userId: user._id }, { session });
        await EmailToken.deleteMany({ userId: user._id }, { session });
        action = 'staff.bootstrap.promote-member';
      } else {
        branch = await Branch.findOne({ status: 'active' }).sort({ createdAt: 1 }).session(session);
        if (!branch) {
          [branch] = await Branch.create([{
            name: 'Main Gym',
            status: 'active',
            timezone: 'Asia/Manila',
            currency: 'PHP',
          }], { session });
        }
        [user] = await User.create([{
          emailNormalized: email,
          passwordHash,
          role,
          accountStatus: 'active',
          emailVerifiedAt: new Date(),
          branchId: branch._id,
        }], { session });
        action = 'staff.bootstrap';
      }

      await StaffProfile.updateOne(
        { userId: user._id },
        { $setOnInsert: { branchId: branch._id, displayName } },
        { upsert: true, session },
      );
      await AuditLog.create([{
        branchId: branch._id,
        actorUserId: user._id,
        actorRole: role,
        action,
        resourceType: 'user',
        resourceId: user._id,
        reason: action === 'staff.bootstrap.promote-member'
          ? 'Explicitly approved member-to-staff promotion'
          : 'One-time staff account setup',
      }], { session });
    });
  } finally {
    await session.endSession();
  }
  console.log(`${action === 'staff.bootstrap.promote-member' ? 'Member account promoted' : 'Staff account created'}. Credential values were not displayed.`);
}

createStaff()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    delete process.env.GYM_STAFF_EMAIL;
    delete process.env.GYM_STAFF_PASSWORD;
    delete process.env.GYM_STAFF_ROLE;
    delete process.env.GYM_STAFF_DISPLAY_NAME;
    delete process.env.GYM_STAFF_PROMOTE_MEMBER;
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
