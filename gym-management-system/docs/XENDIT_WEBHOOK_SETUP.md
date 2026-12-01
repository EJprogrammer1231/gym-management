# Xendit Webhook Setup and Verification

## Current status

| Status | Result | Evidence |
| --- | --- | --- |
| CONFIGURED | BLOCKED | No actual Render API domain is present in project deployment settings or local environment. `XENDIT_WEBHOOK_URL` is missing from local `server/.env`. No Xendit Dashboard setting was changed. |
| CONNECTED | NOT VERIFIED | The deployed endpoint cannot be tested until its public API domain is known. Local automated tests cover the route boundary, not Render reachability. |
| VERIFIED | NOT VERIFIED | No live Xendit notification was received from the provider. |
| SANDBOX TESTED | BLOCKED | No verified sandbox key/domain/dashboard configuration is available for a real sandbox checkout. |

The user reports that the backend is deployed on Render, but the project has no Render service configuration, deployment URL, `RENDER_EXTERNAL_URL`, or production `VITE_API_URL`. The local frontend API fallback points to localhost and is not evidence of the deployed backend domain. Do not infer or guess a Render URL.

## Endpoint inspected

- Method: `POST`
- Route: `/api/v1/webhooks/payments/xendit`
- Expected full URL: `https://<confirmed-render-api-domain>/api/v1/webhooks/payments/xendit`
- Registration: The payment router is mounted under `/api/v1` in `server/src/app.js`.
- Callback authentication: Requires `X-Callback-Token` to match `XENDIT_CALLBACK_TOKEN`; comparison is timing-safe. Missing server configuration returns `503`; a missing or invalid request token returns `401`.
- Callback handling: Accepts invoice statuses `PAID`, `PENDING`, `FAILED`, and `EXPIRED`; validates invoice external ID, amount, currency, and the saved invoice reference against the payment. Only a valid `PAID` notification can verify payment and activate an eligible membership, inside a MongoDB transaction. Duplicate event IDs are idempotent.
- Unexpected or mismatched callbacks do not activate a membership.

## Environment findings

Values were checked without printing credentials:

- Local `NODE_ENV` is `development`.
- `XENDIT_SECRET_KEY` is present locally but does not match the development key prefix required by the current service configuration. Its mode cannot be verified; do not treat it as a valid test key until replaced/confirmed from Xendit Test Mode.
- `XENDIT_CALLBACK_TOKEN` is present locally, but its match with Render and the Xendit Dashboard cannot be verified.
- Local `XENDIT_WEBHOOK_URL` is missing.
- Local `APP_URL` points to localhost; it is not the Render frontend URL.
- `server/.env.example` documents the variables but contains no values.
- Render environment settings are not accessible from the checked-out project. No credential was changed or copied.

`XENDIT_WEBHOOK_URL` is currently used by `server/src/services/xendit.js` only to gate checkout configuration and validate the expected HTTPS route. The app does not automatically configure the Xendit Dashboard; the matching invoice notification URL must be set in Test Mode there.

The service previously selected the required key prefix directly from `NODE_ENV`, which prevented a development/test key on a production-hosted service. An explicit `XENDIT_MODE=test|live` setting now selects the required key prefix independently of `NODE_ENV`; the default remains `live` for `NODE_ENV=production` and `test` otherwise. This enables an intentional sandbox deployment without accepting a live key in test mode. Set `XENDIT_MODE=test` on Render for this requested sandbox setup.

## Local test evidence

The backend suite passed after the configuration change: 4 test files, 30 tests. These include local Supertest checks for missing/invalid callback tokens, malformed callbacks, mocked settlement/idempotency/state transitions, and configuration tests proving explicit Test Mode accepts only a development key prefix even when `NODE_ENV=production`. They do not prove that the Render service is reachable, that a valid live provider notification was received, or that a sandbox payment settled against the deployed MongoDB.

No manually fabricated callback was treated as proof of a real transaction. No Xendit Dashboard or production/live setting was changed.

## Required next steps

1. Provide the exact public Render **backend API base URL** (for example, the service's confirmed `https://...onrender.com` address). Do not provide credentials.
2. Confirm permission before any Test Mode Dashboard change. Dashboard authentication/MFA, if requested, must be completed by the account owner.
3. Configure Render environment variables without placing secrets in the repository:
   - `XENDIT_MODE=test`: explicitly keep the deployed backend on Xendit Test Mode.
   - `XENDIT_SECRET_KEY`: confirmed Xendit Test Mode secret key with the expected development key prefix.
   - `XENDIT_CALLBACK_TOKEN`: strong callback token, matching the Test Mode Dashboard value.
   - `XENDIT_WEBHOOK_URL`: `https://<confirmed-render-api-domain>/api/v1/webhooks/payments/xendit`.
   - `APP_URL`: the deployed frontend HTTPS URL used for checkout return links.
4. Configure the invoice payment notification in the Xendit Test Mode Dashboard with that exact callback URL and matching callback token.
5. Test HTTPS health and webhook responses on the confirmed domain; then make a low-value official sandbox checkout and verify the actual provider callback, payment, membership, receipt, and duplicate handling.

Do not use Live Mode or real money. Until those steps are completed, webhook URL configuration, live connectivity, provider verification, and sandbox payment remain unverified/blocked.
