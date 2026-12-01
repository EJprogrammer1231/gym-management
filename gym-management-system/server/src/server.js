require('dotenv').config();

const mongoose = require('mongoose');
const { loadEnv } = require('./config/env');
const { createApp } = require('./app');
const { Branch } = require('./modules/models');

async function start() {
  const env = loadEnv();

  if (env.mongoUri) {
    await mongoose.connect(env.mongoUri);
    await Branch.findOneAndUpdate(
      { name: 'Main Gym' },
      { $setOnInsert: { name: 'Main Gym', status: 'active', timezone: 'Asia/Manila', currency: 'PHP' } },
      { upsert: true, returnDocument: 'after' },
    );
  }

  const app = createApp(env);
  app.listen(env.port, () => {
    console.log(`Gym Management API listening on port ${env.port}`);
  });
}

start().catch((error) => {
  console.error('Unable to start API', error);
  process.exit(1);
});
