import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { calculateValidity } = require('../src/modules/membership');
const { MembershipPlan } = require('../src/modules/models');

describe('membership plan validation', () => {
  it('accepts a valid plan without requiring an obsolete middleware callback', async () => {
    const plan = new MembershipPlan({
      branchId: '65f000000000000000000001',
      name: 'Monthly',
      type: 'monthly',
      priceMinor: 10000,
      durationDays: 30,
    });

    await expect(plan.validate()).resolves.toBeUndefined();
  });

  it('requires a duration for non-lifetime plans', async () => {
    const plan = new MembershipPlan({
      branchId: '65f000000000000000000001',
      name: 'Monthly',
      type: 'monthly',
      priceMinor: 10000,
    });

    await expect(plan.validate()).rejects.toThrow('durationDays is required');
  });
});

describe('membership validity', () => {
  it('does not assign an expiry to lifetime memberships', () => {
    const result = calculateValidity({ type: 'lifetime', durationDays: undefined }, null);
    expect(result.expiresAt).toBeNull();
  });

  it('adds a monthly plan duration to an existing active expiry', () => {
    const existing = {
      status: 'active',
      expiresAt: new Date('2027-03-01T00:00:00.000Z'),
    };
    const result = calculateValidity({ type: 'monthly', durationDays: 30 }, existing);
    expect(result.expiresAt.toISOString()).toBe('2027-03-31T00:00:00.000Z');
  });

  it('starts from now when no active membership exists', () => {
    const before = Date.now();
    const result = calculateValidity({ type: 'daily', durationDays: 1 }, null);
    expect(result.startsAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(result.expiresAt.getTime()).toBeGreaterThan(result.startsAt.getTime());
  });
});
