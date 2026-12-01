import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const {
  Payment,
  PaymentEvent,
  Membership,
  Member,
  Receipt,
  AuditLog,
  Session,
  User,
} = require('../src/modules/models');

const originalToken = process.env.XENDIT_CALLBACK_TOKEN;
afterEach(() => {
  vi.restoreAllMocks();
  if (originalToken === undefined) delete process.env.XENDIT_CALLBACK_TOKEN;
  else process.env.XENDIT_CALLBACK_TOKEN = originalToken;
});

const paymentId = '65f000000000000000000001';
const membershipId = '65f000000000000000000002';
const memberId = '65f000000000000000000003';
const invoiceId = 'invoice-123';
const callbackToken = 'expected-token';

function setupSettlementMocks({ membershipFound = true } = {}) {
  const events = new Set();
  const payment = {
    _id: paymentId,
    provider: 'xendit',
    providerReference: invoiceId,
    amountMinor: 125000,
    currency: 'PHP',
    status: 'pending',
    membershipId,
    memberId,
    branchId: '65f000000000000000000004',
    save: vi.fn(async function save() { return this; }),
  };
  const membership = {
    _id: membershipId,
    memberId,
    branchId: payment.branchId,
    status: 'pending',
    planSnapshot: { type: 'fixed', durationDays: 30 },
    save: vi.fn(async function save() { return this; }),
  };
  const member = { _id: memberId, userId: '65f000000000000000000005' };
  const session = {
    withTransaction: vi.fn(async (callback) => callback()),
    endSession: vi.fn(),
  };

  vi.spyOn(mongoose, 'startSession').mockResolvedValue(session);
  vi.spyOn(PaymentEvent, 'exists').mockImplementation((query) => ({
    session: async () => events.has(query.eventId),
  }));
  vi.spyOn(PaymentEvent, 'create').mockImplementation(async ([record]) => [{
    ...record,
    save: vi.fn(async function save() {
      events.add(record.eventId);
      return this;
    }),
  }]);
  vi.spyOn(Payment, 'findOne').mockImplementation(() => ({
    session: async () => payment,
  }));
  vi.spyOn(Membership, 'findOne').mockImplementation((query) => {
    if (query._id && !query._id.$ne) {
      return { session: async () => (membershipFound ? membership : null) };
    }
    return { sort: () => ({ session: async () => null }) };
  });
  vi.spyOn(Membership, 'updateOne').mockImplementation(async () => {
    if (membership.status === 'pending') membership.status = 'cancelled';
    return { modifiedCount: 1 };
  });
  vi.spyOn(Member, 'findById').mockImplementation(() => ({
    session: async () => member,
  }));
  vi.spyOn(Receipt, 'updateOne').mockResolvedValue({ upsertedCount: 1 });
  vi.spyOn(AuditLog, 'create').mockResolvedValue([]);

  return { payment, membership, session, events };
}

function callbackPayload(overrides = {}) {
  return {
    id: invoiceId,
    external_id: paymentId,
    status: 'PAID',
    amount: 1250,
    currency: 'PHP',
    payment_id: 'payment-456',
    paid_at: '2026-01-02T03:04:05.000Z',
    ...overrides,
  };
}

async function postCallback(app, payload) {
  return request(app)
    .post('/api/v1/webhooks/payments/xendit')
    .set('x-callback-token', callbackToken)
    .send(payload);
}

describe('Xendit webhook boundary', () => {
  it('rejects invalid callback tokens without requiring a browser CSRF token', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = 'expected-token';
    const app = createApp({ clientOrigins: ['http://localhost:5173'] });
    const response = await request(app)
      .post('/api/v1/webhooks/payments/xendit')
      .set('x-callback-token', 'wrong-token')
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('INVALID_WEBHOOK_TOKEN');
  });

  it('rejects malformed callbacks after token verification', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = 'expected-token';
    const app = createApp({ clientOrigins: ['http://localhost:5173'] });
    const response = await request(app)
      .post('/api/v1/webhooks/payments/xendit')
      .set('x-callback-token', 'expected-token')
      .send({ id: 'not-an-invoice' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_WEBHOOK_PAYLOAD');
  });

  it('fails closed while the callback token is not configured', async () => {
    delete process.env.XENDIT_CALLBACK_TOKEN;
    const app = createApp({ clientOrigins: ['http://localhost:5173'] });
    const response = await request(app)
      .post('/api/v1/webhooks/payments/xendit')
      .send({});

    expect(response.status).toBe(503);
    expect(response.body.code).toBe('XENDIT_WEBHOOK_NOT_CONFIGURED');
  });
});

describe('Xendit webhook settlement', () => {
  it('records pending callbacks without activating a membership', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    const app = createApp({ clientOrigins: [] });

    const response = await postCallback(app, callbackPayload({ status: 'PENDING' }));

    expect(response.status).toBe(200);
    expect(state.payment.status).toBe('pending');
    expect(state.membership.status).toBe('pending');
    expect(state.membership.save).not.toHaveBeenCalled();
    expect(Receipt.updateOne).not.toHaveBeenCalled();
  });

  it('verifies payment and activates the matching membership only after a paid callback', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    const app = createApp({ clientOrigins: [] });

    const response = await postCallback(app, callbackPayload());

    expect(response.status).toBe(200);
    expect(state.payment.status).toBe('verified');
    expect(state.payment.providerPaymentReference).toBe('payment-456');
    expect(state.membership.status).toBe('active');
    expect(state.membership.save).toHaveBeenCalledOnce();
    expect(Receipt.updateOne).toHaveBeenCalledOnce();
    expect(AuditLog.create).toHaveBeenCalledOnce();
    expect(PaymentEvent.create).toHaveBeenCalledOnce();
  });

  it('treats a repeated paid callback as idempotent', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    const app = createApp({ clientOrigins: [] });

    const first = await postCallback(app, callbackPayload());
    const second = await postCallback(app, callbackPayload());

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(state.payment.status).toBe('verified');
    expect(state.membership.save).toHaveBeenCalledOnce();
    expect(Receipt.updateOne).toHaveBeenCalledOnce();
    expect(PaymentEvent.create).toHaveBeenCalledOnce();
  });

  it.each([
    ['amount', { amount: 1 }],
    ['currency', { currency: 'USD' }],
  ])('rejects a callback with a mismatched %s', async (_label, mismatch) => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    const app = createApp({ clientOrigins: [] });

    const response = await postCallback(app, callbackPayload(mismatch));

    expect(response.status).toBe(200);
    expect(state.payment.status).toBe('pending');
    expect(state.membership.status).toBe('pending');
    expect(Receipt.updateOne).not.toHaveBeenCalled();
  });

  it('can process the correct amount after rejecting a mismatched callback', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    const app = createApp({ clientOrigins: [] });

    const invalid = await postCallback(app, callbackPayload({ amount: 1 }));
    const corrected = await postCallback(app, callbackPayload());

    expect(invalid.status).toBe(200);
    expect(corrected.status).toBe(200);
    expect(state.payment.status).toBe('verified');
    expect(state.membership.status).toBe('active');
    expect(PaymentEvent.create).toHaveBeenCalledTimes(2);
  });

  it('rejects a paid callback when its membership does not match the payment', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks({ membershipFound: false });
    const app = createApp({ clientOrigins: [] });

    const response = await postCallback(app, callbackPayload());

    expect(response.status).toBe(200);
    expect(state.payment.status).toBe('pending');
    expect(state.membership.status).toBe('pending');
    expect(Receipt.updateOne).not.toHaveBeenCalled();
  });

  it('rejects callbacks for an invoice reference different from the payment record', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    state.payment.providerReference = 'different-invoice';
    const app = createApp({ clientOrigins: [] });

    const response = await postCallback(app, callbackPayload());

    expect(response.status).toBe(200);
    expect(state.payment.status).toBe('pending');
    expect(state.membership.status).toBe('pending');
    expect(Receipt.updateOne).not.toHaveBeenCalled();
  });

  it('cancels expired payments and rejects a later paid callback', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    const app = createApp({ clientOrigins: [] });

    const expired = await postCallback(app, callbackPayload({ status: 'EXPIRED' }));
    const latePaid = await postCallback(app, callbackPayload());

    expect(expired.status).toBe(200);
    expect(latePaid.status).toBe(200);
    expect(state.payment.status).toBe('cancelled');
    expect(state.membership.status).toBe('cancelled');
    expect(state.membership.save).not.toHaveBeenCalled();
    expect(Receipt.updateOne).not.toHaveBeenCalled();
    expect(PaymentEvent.create).toHaveBeenCalledTimes(2);
  });

  it('marks failed payments failed and cancels their pending memberships', async () => {
    process.env.XENDIT_CALLBACK_TOKEN = callbackToken;
    const state = setupSettlementMocks();
    const app = createApp({ clientOrigins: [] });

    const response = await postCallback(app, callbackPayload({ status: 'FAILED' }));

    expect(response.status).toBe(200);
    expect(state.payment.status).toBe('failed');
    expect(state.membership.status).toBe('cancelled');
    expect(state.membership.save).not.toHaveBeenCalled();
    expect(Receipt.updateOne).not.toHaveBeenCalled();
  });
});

describe('Xendit refund safeguards', () => {
  it('rejects refund requests for Xendit payments before changing their state', async () => {
    const ownerId = '65f000000000000000000006';
    const owner = {
      _id: ownerId,
      role: 'owner',
      branchId: '65f000000000000000000004',
      accountStatus: 'active',
    };
    const payment = {
      _id: paymentId,
      provider: 'xendit',
      status: 'verified',
    };
    const session = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn(),
    };
    vi.spyOn(Session, 'findOne').mockResolvedValue({ userId: ownerId, _id: 'session-id' });
    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockResolvedValue(owner),
    });
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session);
    vi.spyOn(Payment, 'findOne').mockReturnValue({
      session: async () => payment,
    });
    const updatePayment = vi.spyOn(Payment, 'findOneAndUpdate');
    const createRefund = vi.spyOn(require('../src/modules/models').Refund, 'create');
    const app = createApp({ clientOrigins: [] });

    const response = await request(app)
      .post(`/api/v1/payments/${paymentId}/refunds`)
      .set('Cookie', 'gym_session=test-session; gym_csrf=test-csrf')
      .set('x-csrf-token', 'test-csrf')
      .send({ reason: 'Customer requested refund' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('XENDIT_REFUND_NOT_AUTOMATED');
    expect(updatePayment).not.toHaveBeenCalled();
    expect(createRefund).not.toHaveBeenCalled();
  });
});
