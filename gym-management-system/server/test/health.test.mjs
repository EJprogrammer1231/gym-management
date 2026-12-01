import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const request = require('supertest');
const { createApp } = require('../src/app');

describe('API health', () => {
  it('returns a healthy service response', async () => {
    const app = createApp({
      clientOrigins: ['http://localhost:5173'],
    });

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      service: 'gym-management-api',
      status: 'healthy',
    });
  });

  it('returns a structured 404 response', async () => {
    const app = createApp({
      clientOrigins: ['http://localhost:5173'],
    });

    const response = await request(app).get('/api/v1/missing');

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });

  it('rejects state-changing requests without a CSRF token', async () => {
    const app = createApp({
      clientOrigins: ['http://localhost:5173'],
    });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'member@example.com', password: 'a-long-password' });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe('CSRF_INVALID');
    expect(response.headers['set-cookie']).toEqual(expect.arrayContaining([
      expect.stringContaining('gym_csrf='),
    ]));
  });
});
