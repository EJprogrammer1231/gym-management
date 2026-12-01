const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { notFound, errorHandler } = require('./middleware/error-handler');
const { csrfProtection } = require('./middleware/csrf');
const { createAuthRouter } = require('./modules/auth');
const { createMembershipRouter } = require('./modules/membership');
const { createPaymentRouter } = require('./modules/payment');
const { createAttendanceRouter } = require('./modules/attendance');
const { createMemberRouter } = require('./modules/member');
const { createReportRouter } = require('./modules/reports');
const { createCommunicationRouter } = require('./modules/communication');

function createApp(env) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.clientOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(Object.assign(new Error('Origin is not allowed'), { status: 403 }));
      },
      credentials: true,
    }),
  );
  app.use(csrfProtection);
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
    }),
  );

  app.get('/api/v1/health', (req, res) => {
    res.status(200).json({
      success: true,
      service: 'gym-management-api',
      status: 'healthy',
    });
  });

  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1', createMembershipRouter());
  app.use('/api/v1', createPaymentRouter());
  app.use('/api/v1', createAttendanceRouter());
  app.use('/api/v1', createMemberRouter());
  app.use('/api/v1', createReportRouter());
  app.use('/api/v1', createCommunicationRouter());

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
