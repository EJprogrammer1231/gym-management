# Xendit Payment Integration Audit

## Status summary

| Area | Status | Evidence |
| --- | --- | --- |
| Hosted invoice creation and retry recovery | PASS — automated tests | Provider requests are mocked in `server/test/xendit.test.mjs` |
| Callback token and payload boundary | PASS — automated tests | Boundary coverage in `server/test/xendit-webhook.test.mjs` |
| Payment settlement, duplicate delivery, amount/currency/member matching | PASS — mocked persistence tests | Settlement tests use mocked Mongoose methods, not a database |
| Late paid callback after expiry/failure | PASS — mocked persistence tests | Payment state transition tests |
| Xendit refunds | Blocked by design | Xendit refund requests and marking them issued are rejected |
| Sandbox transaction | BLOCKED / NOT TESTED | No Xendit credentials or public callback URL are configured |
| Production readiness | NOT READY | No real provider verification, public callback reachability test, or operational reconciliation |

`npm test` passed: 4 test files, 30 tests. Passing mocked tests does not establish provider or database integration.

## Flow reviewed

1. The member purchase endpoint derives the amount and currency from the saved plan and stores a pending payment with an idempotency key.
2. The server looks up an invoice by the payment's `external_id` before creating one. It attempts lookup recovery if invoice creation times out or returns an error, preventing a blind duplicate create on client retries.
3. The member is redirected to Xendit's hosted invoice page. The browser return URL is informational and does not settle a payment.
4. The callback endpoint checks `X-Callback-Token` using a timing-safe comparison, validates the payload, and matches the invoice ID, amount, and currency to the pending payment.
5. In a MongoDB transaction, a valid `PAID` event verifies the payment, activates the eligible membership, creates a receipt, and writes an audit record. Duplicate events are deduplicated by a unique provider/event ID.
6. `PENDING` callbacks do not activate memberships. `EXPIRED` and `FAILED` callbacks cancel the pending membership and terminally update the payment. Later `PAID` callbacks cannot reactivate those terminal payments.

## Findings and safeguards

- **Checkout configuration is fail-closed.** Checkout requires a valid `XENDIT_MODE` (`test` or `live`), the matching key prefix, callback token, app URL, and a public HTTPS webhook URL at `/api/v1/webhooks/payments/xendit`. `XENDIT_MODE=test` explicitly permits a test key on a production-hosted backend; defaults remain live for `NODE_ENV=production` and test otherwise. A URL check does not prove DNS resolution, public reachability, or correct dashboard configuration.
- **Callbacks are validated against server-side records.** Amount and currency come from the payment record; the external ID and invoice reference must also match. A membership must match the payment's member and branch.
- **Rejected semantic callbacks are acknowledged with HTTP 200 after recording a rejected event.** This avoids retry storms for a bad invoice/payment match, but rejected events currently need operational monitoring; no alert or admin review workflow was verified.
- **Duplicate handling is protected by a unique provider/event index and payment state checks.** Event fingerprints include invoice ID, status, payment ID, amount, and currency so that a malformed amount callback does not suppress a later corrected callback.
- **Xendit refunds are deliberately unsupported.** The app rejects new refund requests for Xendit payments and does not allow an Xendit refund request to be marked issued through the app. A refund must not be represented as complete until provider completion and ledger reconciliation are implemented and verified.
- **MongoDB transaction behavior was not verified against a live replica set.** The settlement tests mock persistence and cannot validate transaction deployment requirements or real unique-index behavior.

## Test evidence and limits

Run the backend tests from the project root:

```powershell
npm test --prefix server
```

The Xendit service tests mock HTTP calls and cover configuration gates, callback token comparison, invoice creation/reuse, duplicate-create recovery, invalid invoices, and provider errors. Webhook tests mock Mongoose methods and cover token/payload validation, pending/paid/failed/expired transitions, duplicate delivery, amount/currency/invoice/member mismatches, corrected callbacks, late payment after expiry, and refund-request blocking. They do not make a charge, call Xendit, or exercise MongoDB transactions.

The client production build passed. Client lint exited successfully with nine existing React effect/dependency warnings in `client/src/App.jsx`; no lint rules were changed for this audit.

No live sandbox API transaction or provider callback was performed. An attempted fetch of the Xendit callback documentation URL returned HTTP 404 in this environment, so provider-specific payload/API assumptions still require confirmation against current Xendit documentation or a controlled test-mode integration.

## Readiness blockers

Before sandbox verification:

1. Configure a test-mode `XENDIT_SECRET_KEY`, a strong `XENDIT_CALLBACK_TOKEN`, and the exact public HTTPS `XENDIT_WEBHOOK_URL` in the server environment.
2. Configure the matching callback URL and token in the Xendit test-mode dashboard.
3. Verify the callback URL is reachable from outside the network and that MongoDB supports transactions.
4. Use a low-value test-mode checkout, confirm the callback and resulting payment/membership/receipt records, then repeat a callback to verify idempotency.
5. Test expiry/failure and recovery paths, and verify rejected events can be monitored.

Before production:

- Complete sandbox end-to-end testing and independent review of the current Xendit API contract.
- Add operational alerting and a reconciliation process for rejected, missing, delayed, or disputed callbacks.
- Implement provider refund execution and reconciliation before enabling Xendit refunds.
- Configure and validate production-only credentials, TLS, public endpoint reachability, backups, audit retention, and incident-response ownership.
