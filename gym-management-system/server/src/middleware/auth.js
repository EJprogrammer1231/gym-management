const crypto = require('node:crypto');
const { Session, User } = require('../modules/models');

async function createSession(user) {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await Session.create({ tokenHash, userId: user._id, expiresAt });
  return { token, expiresAt };
}

async function authenticate(req, res, next) {
  const token = req.cookies?.gym_session;
  if (!token) {
    res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: 'Authentication is required.' });
    return undefined;
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const session = await Session.findOne({ tokenHash, expiresAt: { $gt: new Date() } });
    if (!session) {
      res.status(401).json({ success: false, code: 'INVALID_SESSION', message: 'The session is invalid or expired.' });
      return undefined;
    }
    const user = await User.findById(session.userId).select('_id role branchId accountStatus');
    if (!user || user.accountStatus !== 'active') {
      await Session.deleteOne({ _id: session._id });
      res.status(401).json({ success: false, code: 'INVALID_SESSION', message: 'The session is invalid or expired.' });
      return undefined;
    }
    req.auth = { sub: String(user._id), role: user.role, branchId: String(user.branchId || '') };
    req.sessionId = session._id;
    next();
  } catch (error) {
    next(error);
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'You are not authorized to perform this action.' });
      return;
    }
    next();
  };
}

module.exports = { authenticate, authorize, createSession };
