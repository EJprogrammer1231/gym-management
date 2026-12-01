const requiredForProduction = ['MONGODB_URI', 'SESSION_SECRET', 'CLIENT_ORIGINS'];

function loadEnv() {
  const env = {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT || 5000),
    mongoUri: process.env.MONGODB_URI,
    sessionSecret: process.env.SESSION_SECRET,
    clientOrigins: (process.env.CLIENT_ORIGINS || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    appUrl: process.env.APP_URL || 'http://localhost:5173',
  };

  if (!env.sessionSecret || env.sessionSecret.length < 32 || /replace-with|change-me|your-secret/i.test(env.sessionSecret)) {
    throw new Error('SESSION_SECRET must contain at least 32 characters');
  }
  if (!env.mongoUri || !/^mongodb(\+srv)?:\/\//.test(env.mongoUri)) {
    throw new Error('MONGODB_URI must be a valid MongoDB connection URI');
  }

  if (env.nodeEnv === 'production') {
    for (const key of requiredForProduction) {
      if (!process.env[key]) {
        throw new Error(`Missing required environment variable: ${key}`);
      }
    }
  }

  return env;
}

module.exports = { loadEnv };
