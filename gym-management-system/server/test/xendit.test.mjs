import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const {
  callbackTokenMatches,
  createOrRetrieveInvoice,
  isXenditConfigured,
  xenditRequest,
} = require('../src/services/xendit');

const env = {
  XENDIT_SECRET_KEY: 'xnd_development-test-secret',
  XENDIT_CALLBACK_TOKEN: 'callback-token',
  APP_URL: 'http://localhost:5173',
  XENDIT_WEBHOOK_URL: 'https://api.example.com/api/v1/webhooks/payments/xendit',
};

function jsonResponse(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

describe('Xendit hosted checkout', () => {
  it('requires both checkout and webhook configuration', () => {
    expect(isXenditConfigured(env)).toBe(true);
    expect(isXenditConfigured({ ...env, XENDIT_CALLBACK_TOKEN: '' })).toBe(false);
    expect(isXenditConfigured({ ...env, APP_URL: 'not-a-url' })).toBe(false);
    expect(isXenditConfigured({ ...env, XENDIT_SECRET_KEY: 'xnd_production-live-key' })).toBe(false);
    expect(isXenditConfigured({ ...env, XENDIT_SECRET_KEY: 'unrecognized-key' })).toBe(false);
    expect(isXenditConfigured({ ...env, XENDIT_WEBHOOK_URL: 'http://localhost:5000/api/v1/webhooks/payments/xendit' })).toBe(false);
    expect(isXenditConfigured({ ...env, NODE_ENV: 'production' })).toBe(false);
    expect(isXenditConfigured({ ...env, NODE_ENV: 'production', XENDIT_SECRET_KEY: 'xnd_production-live-key', APP_URL: 'https://gym.example.com' })).toBe(true);
    expect(isXenditConfigured({
      ...env,
      NODE_ENV: 'production',
      XENDIT_MODE: 'test',
      APP_URL: 'https://gym.example.com',
    })).toBe(true);
    expect(isXenditConfigured({
      ...env,
      NODE_ENV: 'production',
      XENDIT_MODE: 'test',
      XENDIT_SECRET_KEY: 'xnd_production-live-key',
      APP_URL: 'https://gym.example.com',
    })).toBe(false);
    expect(isXenditConfigured({
      ...env,
      NODE_ENV: 'production',
      XENDIT_MODE: 'unknown',
      APP_URL: 'https://gym.example.com',
    })).toBe(false);
  });

  it('compares webhook tokens safely and rejects missing or different tokens', () => {
    expect(callbackTokenMatches('callback-token', 'callback-token')).toBe(true);
    expect(callbackTokenMatches('callback-token', 'callback-token-2')).toBe(false);
    expect(callbackTokenMatches(undefined, 'callback-token')).toBe(false);
  });

  it('creates a hosted invoice with server-side authorization and reuses its checkout URL', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({
        id: 'invoice-123',
        external_id: '65f000000000000000000001',
        amount: 1250,
        currency: 'PHP',
        invoice_url: 'https://checkout.xendit.co/web/invoice-123',
        expiry_date: '2026-12-03T00:00:00.000Z',
      }));

    const checkout = await createOrRetrieveInvoice({
      paymentId: '65f000000000000000000001',
      amountMinor: 125000,
      currency: 'PHP',
      payerEmail: 'member@example.com',
      description: 'Monthly membership',
      env,
      fetchImpl,
    });

    expect(checkout.providerReference).toBe('invoice-123');
    expect(checkout.checkoutUrl).toBe('https://checkout.xendit.co/web/invoice-123');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [url, options] = fetchImpl.mock.calls[1];
    expect(url).toBe('https://api.xendit.co/v2/invoices');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe(`Basic ${Buffer.from(`${env.XENDIT_SECRET_KEY}:`).toString('base64')}`);
    expect(JSON.parse(options.body)).toMatchObject({
      external_id: '65f000000000000000000001',
      amount: 1250,
      currency: 'PHP',
      payer_email: 'member@example.com',
      invoice_duration: 86400,
    });
  });

  it('reuses an existing invoice and never creates a duplicate', async () => {
    const invoice = {
      id: 'invoice-existing',
      external_id: '65f000000000000000000002',
      amount: 250,
      currency: 'PHP',
      invoice_url: 'https://checkout.xendit.co/web/invoice-existing',
    };
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse([invoice]));

    const checkout = await createOrRetrieveInvoice({
      paymentId: invoice.external_id,
      amountMinor: 25000,
      currency: 'PHP',
      payerEmail: 'member@example.com',
      description: 'Day pass',
      env,
      fetchImpl,
    });

    expect(checkout.providerReference).toBe(invoice.id);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('recovers the invoice after a duplicate-create response', async () => {
    const invoice = {
      id: 'invoice-raced',
      external_id: '65f000000000000000000004',
      amount: 125,
      currency: 'PHP',
      invoice_url: 'https://checkout.xendit.co/web/invoice-raced',
    };
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ error_code: 'DUPLICATE_EXTERNAL_ID' }, 409))
      .mockResolvedValueOnce(jsonResponse([invoice]));

    const checkout = await createOrRetrieveInvoice({
      paymentId: invoice.external_id,
      amountMinor: 12500,
      currency: 'PHP',
      payerEmail: 'member@example.com',
      description: 'Monthly membership',
      env,
      fetchImpl,
    });

    expect(checkout.providerReference).toBe(invoice.id);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('does not return an expired invoice for checkout', async () => {
    const invoice = {
      id: 'invoice-expired',
      external_id: '65f000000000000000000005',
      amount: 125,
      currency: 'PHP',
      invoice_url: 'https://checkout.xendit.co/web/invoice-expired',
      status: 'EXPIRED',
    };
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse([invoice]));

    await expect(createOrRetrieveInvoice({
      paymentId: invoice.external_id,
      amountMinor: 12500,
      currency: 'PHP',
      payerEmail: 'member@example.com',
      description: 'Monthly membership',
      env,
      fetchImpl,
    })).rejects.toMatchObject({ code: 'XENDIT_CHECKOUT_EXPIRED' });
  });

  it('rejects invoice details that do not match the payment amount', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({
        id: 'invoice-wrong-amount',
        external_id: '65f000000000000000000003',
        amount: 10,
        currency: 'PHP',
        invoice_url: 'https://checkout.xendit.co/web/invoice-wrong-amount',
      }));

    await expect(createOrRetrieveInvoice({
      paymentId: '65f000000000000000000003',
      amountMinor: 2000,
      currency: 'PHP',
      payerEmail: 'member@example.com',
      description: 'Day pass',
      env,
      fetchImpl,
    })).rejects.toMatchObject({ code: 'XENDIT_INVALID_INVOICE' });
  });

  it('does not expose provider response details on API failures', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse({ message: 'sensitive provider detail' }, 401));
    await expect(xenditRequest('GET', '/v2/invoices', { env, fetchImpl }))
      .rejects.toMatchObject({ code: 'XENDIT_REQUEST_FAILED' });
  });
});
