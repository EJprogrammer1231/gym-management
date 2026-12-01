const crypto = require('node:crypto');

const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const exemptPath = /^\/api\/v1\/webhooks\/payments\//;

function csrfProtection(req, res, next) {
  let token = req.cookies.gym_csrf;
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie('gym_csrf', token, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
    });
  }

  if (unsafeMethods.has(req.method) && !exemptPath.test(req.path)) {
    const submitted = req.get('x-csrf-token');
    if (!submitted || submitted !== token) {
      res.status(403).json({ success: false, code: 'CSRF_INVALID', message: 'Request could not be verified.' });
      return;
    }
  }
  next();
}

module.exports = { csrfProtection };
