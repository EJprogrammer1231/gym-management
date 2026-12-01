const { timingSafeEqual } = require('node:crypto');

const apiBaseUrl = 'https://api.xendit.co';
const webhookPath = '/api/v1/webhooks/payments/xendit';

function isPublicWebhookUrl(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === 'https:'
      && url.pathname === webhookPath
      && !url.search
      && !url.hash
      && hostname !== 'localhost'
      && !hostname.endsWith('.localhost')
      && !hostname.endsWith('.local')
      && !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
      && !hostname.includes(':');
  } catch {
    return false;
  }
}

function isXenditConfigured(env = process.env) {
  const mode = env.XENDIT_MODE || (env.NODE_ENV === 'production' ? 'live' : 'test');
  if (!['test', 'live'].includes(mode)) return false;
  const expectedKeyPrefix = mode === 'live' ? 'xnd_production-' : 'xnd_development-';
  if (!env.XENDIT_SECRET_KEY?.startsWith(expectedKeyPrefix)) return false;
  if (!(
    env.XENDIT_SECRET_KEY
    && env.XENDIT_CALLBACK_TOKEN
    && env.APP_URL
  )) return false;
  try {
    const appUrl = new URL(env.APP_URL);
    const appUrlIsSecure = appUrl.protocol === 'https:';
    const localDevelopmentUrl = env.NODE_ENV !== 'production'
      && appUrl.protocol === 'http:'
      && ['localhost', '127.0.0.1'].includes(appUrl.hostname);
    return (appUrlIsSecure || localDevelopmentUrl) && isPublicWebhookUrl(env.XENDIT_WEBHOOK_URL);
  } catch {
    return false;
  }
}

function callbackTokenMatches(submitted, expected) {
  if (typeof submitted !== 'string' || typeof expected !== 'string') return false;
  const submittedBuffer = Buffer.from(submitted);
  const expectedBuffer = Buffer.from(expected);
  return submittedBuffer.length === expectedBuffer.length
    && timingSafeEqual(submittedBuffer, expectedBuffer);
}

async function xenditRequest(method, path, options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (!env.XENDIT_SECRET_KEY) {
    throw Object.assign(new Error('Xendit checkout is not configured.'), {
      status: 503,
      code: 'XENDIT_NOT_CONFIGURED',
    });
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('The server runtime does not support HTTP requests.');
  }

  let response;
  try {
    response = await fetchImpl(`${apiBaseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${env.XENDIT_SECRET_KEY}:`).toString('base64')}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw Object.assign(new Error('Unable to reach Xendit. The checkout can be retried safely.'), {
      status: 502,
      code: 'XENDIT_UNAVAILABLE',
    });
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw Object.assign(new Error('Xendit could not process the checkout request.'), {
      status: 502,
      code: 'XENDIT_REQUEST_FAILED',
    });
  }
  return data;
}

function findInvoice(invoices, externalId) {
  if (invoices?.external_id === externalId) return invoices;
  const list = Array.isArray(invoices) ? invoices : invoices?.data;
  return Array.isArray(list)
    ? list.find((invoice) => invoice.external_id === externalId) || null
    : null;
}

function validateInvoice(invoice, externalId, amount, currency) {
  if (
    !invoice
    || typeof invoice.id !== 'string'
    || invoice.external_id !== externalId
    || invoice.amount !== amount
    || String(invoice.currency).toUpperCase() !== currency
    || typeof invoice.invoice_url !== 'string'
    || !invoice.invoice_url.startsWith('https://')
  ) {
    throw Object.assign(new Error('Xendit returned an invalid checkout invoice.'), {
      status: 502,
      code: 'XENDIT_INVALID_INVOICE',
    });
  }
  if (invoice.status === 'EXPIRED') {
    throw Object.assign(new Error('This Xendit checkout has expired. Start a new purchase to try again.'), {
      status: 409,
      code: 'XENDIT_CHECKOUT_EXPIRED',
    });
  }
  return {
    providerReference: invoice.id,
    checkoutUrl: invoice.invoice_url,
    checkoutExpiresAt: invoice.expiry_date ? new Date(invoice.expiry_date) : null,
    status: invoice.status,
  };
}

async function createOrRetrieveInvoice({
  paymentId,
  amountMinor,
  currency,
  payerEmail,
  description,
  env = process.env,
  fetchImpl,
}) {
  if (!isXenditConfigured(env)) {
    throw Object.assign(new Error('Xendit sandbox credentials and callback token are required.'), {
      status: 503,
      code: 'XENDIT_NOT_CONFIGURED',
    });
  }
  const amount = amountMinor / 100;
  const externalId = String(paymentId);
  const query = `?external_id=${encodeURIComponent(externalId)}`;
  const existing = await xenditRequest('GET', `/v2/invoices${query}`, { env, fetchImpl });
  const existingInvoice = findInvoice(existing, externalId);
  if (existingInvoice) return validateInvoice(existingInvoice, externalId, amount, currency);

  const appUrl = new URL(env.APP_URL);
  const successUrl = new URL('/member', appUrl);
  successUrl.searchParams.set('payment', 'return');
  successUrl.searchParams.set('reference', externalId);
  const failureUrl = new URL('/member', appUrl);
  failureUrl.searchParams.set('payment', 'return');
  failureUrl.searchParams.set('reference', externalId);

  let invoice;
  try {
    invoice = await xenditRequest('POST', '/v2/invoices', {
      env,
      fetchImpl,
      body: {
        external_id: externalId,
        amount,
        currency,
        payer_email: payerEmail,
        description,
        invoice_duration: 86400,
        success_redirect_url: successUrl.toString(),
        failure_redirect_url: failureUrl.toString(),
      },
    });
  } catch (error) {
    if (error.code !== 'XENDIT_REQUEST_FAILED' && error.code !== 'XENDIT_UNAVAILABLE') throw error;
    const recovered = await xenditRequest('GET', `/v2/invoices${query}`, { env, fetchImpl });
    const recoveredInvoice = findInvoice(recovered, externalId);
    if (!recoveredInvoice) throw error;
    invoice = recoveredInvoice;
  }
  return validateInvoice(invoice, externalId, amount, currency);
}

module.exports = {
  callbackTokenMatches,
  createOrRetrieveInvoice,
  isPublicWebhookUrl,
  isXenditConfigured,
  xenditRequest,
};
