require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { Branch, User, AuditLog } = require('../modules/models');

async function createOwner() {
  const email = process.env.GYM_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.GYM_OWNER_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set a valid GYM_OWNER_EMAIL for this one-time command.');
  }
  if (!password || password.length < 12 || password.length > 72) {
    throw new Error('Set GYM_OWNER_PASSWORD to 12-72 characters for this one-time command.');
  }

  const env = loadEnv();
  await mongoose.connect(env.mongoUri);
  if (await User.exists({ role: 'owner' })) {
    throw new Error('An owner account already exists; refusing to create another bootstrap owner.');
  }

  let branch = await Branch.findOne({ status: 'active' }).sort({ createdAt: 1 });
  if (!branch) {
    branch = await Branch.create({ name: 'Main Gym', status: 'active', timezone: 'Asia/Manila', currency: 'PHP' });
  }

  const owner = await User.create({
    emailNormalized: email,
    passwordHash: await bcrypt.hash(password, 12),
    role: 'owner',
    accountStatus: 'active',
    emailVerifiedAt: new Date(),
    branchId: branch._id,
  });
  await AuditLog.create({
    branchId: branch._id,
    actorUserId: owner._id,
    actorRole: 'owner',
    action: 'owner.bootstrap',
    resourceType: 'user',
    resourceId: owner._id,
    reason: 'One-time initial owner setup',
  });
  console.log('Initial owner created. Credential values were not displayed.');
}

createOwner()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    delete process.env.GYM_OWNER_EMAIL;
    delete process.env.GYM_OWNER_PASSWORD;
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
