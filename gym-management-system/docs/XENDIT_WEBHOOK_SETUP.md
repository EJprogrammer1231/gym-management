# Xendit Webhook Setup and Verification

## Current status

| Status | Result | Evidence |
| --- | --- | --- |
| CONFIGURED | NOT CONFIRMED | Local `XENDIT_WEBHOOK_URL` now matches the URL below. Render environment settings and Xendit Dashboard configuration were not inspected or changed. |
| CONNECTED | PASS — endpoint reachable | HTTPS health returned 200. Webhook POST probes with a missing token and an invalid token both returned 401, confirming the deployed route is reachable and rejects unauthenticated requests. |
| VERIFIED | NOT VERIFIED | No live Xendit notification was received from the provider. |
| SANDBOX TESTED | BLOCKED | No verified Test Mode dashboard configuration or real sandbox checkout was available. |

The user supplied the deployed backend domain: `https://gym-management-1-1v83.onrender.com`. The project has no Render service configuration or deployment URL stored in source; the local frontend API fallback points to localhost and is not evidence of the deployed domain.

## Endpoint inspected

- Method: `POST`
- Route: `/api/v1/webhooks/payments/xendit`
- Full URL: `https://gym-management-1-1v83.onrender.com/api/v1/webhooks/payments/xendit`
- Registration: The payment router is mounted under `/api/v1` in `server/src/app.js`.
- Callback authentication: Requires `X-Callback-Token` to match `XENDIT_CALLBACK_TOKEN`; comparison is timing-safe. Missing server configuration returns `503`; a missing or invalid request token returns `401`.
- Callback handling: Accepts invoice statuses `PAID`, `PENDING`, `FAILED`, and `EXPIRED`; validates invoice external ID, amount, currency, and the saved invoice reference against the payment. Only a valid `PAID` notification can verify payment and activate an eligible membership, inside a MongoDB transaction. Duplicate event IDs are idempotent.
- Unexpected or mismatched callbacks do not activate a membership.

## Environment findings

Values were checked without printing credentials on `2026-12-02`:

- Local `NODE_ENV` is `development` and `XENDIT_MODE=test`.
- `XENDIT_SECRET_KEY` is present locally but does not match the required test-key prefix. The app's `isXenditConfigured()` check returns false; do not use this value as a confirmed test key.
- `XENDIT_CALLBACK_TOKEN` is present locally, but its match with Render and the Xendit Dashboard cannot be verified.
- Local `XENDIT_WEBHOOK_URL` matches `https://gym-management-1-1v83.onrender.com/api/v1/webhooks/payments/xendit`.
- Local `APP_URL` points to localhost; it is not the Render frontend URL. This is not a suitable production checkout return URL.
- User supplied the Vercel frontend URL `https://gym-management-m14q.vercel.app/login`; use its origin, `https://gym-management-m14q.vercel.app`, for `APP_URL` and `CLIENT_ORIGINS` (do not include `/login`).
- `server/.env.example` documents the variables but contains no values.
- Render environment settings are not accessible from the checked-out project. The deployed endpoint returns 401 for missing and invalid callback tokens, which indicates a callback token is configured remotely, but does not confirm that its value matches the Xendit Dashboard. No credential was changed or copied.

`XENDIT_WEBHOOK_URL` is currently used by `server/src/services/xendit.js` only to gate checkout configuration and validate the expected HTTPS route. The app does not automatically configure the Xendit Dashboard; the matching invoice notification URL must be set in Test Mode there.

The service previously selected the required key prefix directly from `NODE_ENV`, which prevented a development/test key on a production-hosted service. An explicit `XENDIT_MODE=test|live` setting now selects the required key prefix independently of `NODE_ENV`; the default remains `live` for `NODE_ENV=production` and `test` otherwise. This enables an intentional sandbox deployment without accepting a live key in test mode. Set `XENDIT_MODE=test` on Render for this requested sandbox setup.

The deployed Render service version was not identified by the health check. Deploy the updated backend code that supports `XENDIT_MODE=test` before relying on that variable; the checked-out project contains the change, but this workspace has no accessible Git deployment metadata.

## Local test evidence

The backend suite passed after the configuration change: 4 test files, 30 tests. These include local Supertest checks for missing/invalid callback tokens, malformed callbacks, mocked settlement/idempotency/state transitions, and configuration tests proving explicit Test Mode accepts only a development key prefix even when `NODE_ENV=production`.

Live connectivity probes on `2026-12-02`: `GET /api/v1/health` returned HTTP 200 and healthy status; `POST` to the webhook with no token and with an invalid token returned HTTP 401. The probes used no provider credentials and did not verify a payment or membership settlement.

The Vercel root URL serves the frontend HTML, but a direct request to `/login` returned HTTP 404. The React app defines `/login` and `/member` routes, but the repository has no Vercel rewrite configuration. Deep links and Xendit's browser return to `/member` may fail on refresh/redirect until Vercel is configured to serve the SPA entry point for those routes. The production frontend must also set `VITE_API_URL=https://gym-management-1-1v83.onrender.com/api/v1`; the source defaults to localhost when this variable is absent.

The local checkout readiness check returned false because the local key did not match the required Test Mode key prefix. No invoice or charge was created. A real sandbox transaction and membership settlement remain BLOCKED until a valid test key is configured and the deployed Render environment and Dashboard callback are confirmed.

No manually fabricated callback was treated as proof of a real transaction. No Xendit Dashboard or production/live setting was changed.

## Required next steps

1. Replace the local/deployed Xendit key privately with a confirmed Test Mode key whose prefix is accepted by the current service. Do not share it in chat.
2. Set `XENDIT_WEBHOOK_URL` in the Render backend environment to `https://gym-management-1-1v83.onrender.com/api/v1/webhooks/payments/xendit`.
3. Deploy the updated backend code that supports `XENDIT_MODE=test`.
4. Configure Render environment variables without placing secrets in the repository:
   - `XENDIT_MODE=test`: explicitly keep the deployed backend on Xendit Test Mode.
   - `XENDIT_SECRET_KEY`: confirmed Xendit Test Mode secret key with the expected development key prefix.
   - `XENDIT_CALLBACK_TOKEN`: strong callback token, matching the Test Mode Dashboard value.
   - `XENDIT_WEBHOOK_URL`: `https://gym-management-1-1v83.onrender.com/api/v1/webhooks/payments/xendit`.
   - `APP_URL`: the deployed frontend HTTPS URL used for checkout return links.
5. In Vercel, set `VITE_API_URL=https://gym-management-1-1v83.onrender.com/api/v1`, set the SPA rewrite/fallback for `/login` and `/member`, and allow the frontend origin in Render's `CLIENT_ORIGINS`.
6. After login and explicit authorization, configure the invoice payment notification in the Xendit Test Mode Dashboard with that exact callback URL and matching callback token. Dashboard authentication/MFA must be completed by the account owner.
7. Make a low-value official sandbox checkout and verify the actual provider callback, payment, membership, receipt, and duplicate handling.

Do not use Live Mode or real money. Until the URL is saved in Render and Test Mode Dashboard and a real sandbox transaction is verified, provider configuration, notification verification, and sandbox payment remain unverified.
