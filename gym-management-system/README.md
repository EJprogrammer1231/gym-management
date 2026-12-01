# Gym Management Platform

Modular MERN system for a single gym branch, using PHP and Asia/Manila as the operating defaults.

## Status

Core development workflows are implemented, but the app is not production-ready. SMTP is required for verification and invitations; online payments, deployment, backup/recovery, and end-to-end testing remain outstanding.

## Project structure

- `client/` — React, Vite, Tailwind CSS, and Recharts frontend.
- `server/` — Node.js, Express, and MongoDB backend.
- `server/test/` — backend test suite.

## Development

```powershell
npm install --prefix server
npm install --prefix client
npm run dev
```

The development command starts both the API (`http://localhost:5000`) and client (`http://localhost:5173`).

## Environment

Copy `server/.env.example` to `server/.env` and set a MongoDB URI and a random session secret of at least 32 characters. Keep real credentials out of source control. Configure SMTP before using email verification, password recovery, or staff invitations.

Create the first Owner only after configuring the database and secret. Set `GYM_OWNER_EMAIL` and `GYM_OWNER_PASSWORD` in the process environment, then run:

```powershell
npm run create-owner --prefix server
```

The script refuses to create another Owner when one already exists.

For one-time staff setup, set `GYM_STAFF_EMAIL`, `GYM_STAFF_PASSWORD` (12-72 characters), and `GYM_STAFF_ROLE` (`manager`, `receptionist`, or `trainer`), then run:

```powershell
npm run create-staff --prefix server
```

The staff setup script can promote an existing active member only when `GYM_STAFF_PROMOTE_MEMBER=true` is explicitly set. Promotion changes the account role and password, marks the email verified, revokes existing sessions and email tokens, and retains the member record for history. Use this only when the account owner authorizes that change. Credential values are not stored in the repository or `.env`.

Online membership checkout uses Xendit's hosted invoice flow. For testing, set `XENDIT_MODE=test`, and add a Xendit **test-mode** secret key and the webhook callback verification token to `server/.env` as `XENDIT_SECRET_KEY` and `XENDIT_CALLBACK_TOKEN`. `XENDIT_MODE=test` allows a test key on a production-hosted backend without switching Xendit to live payments; the key prefix is still checked. Set `XENDIT_WEBHOOK_URL` to the public HTTPS callback URL shown below; checkout stays disabled if it is missing or points to a local/non-HTTPS address. Keep the credentials private. `APP_URL` is used for the post-checkout return URL.

Configure the Xendit invoice paid/expired callback URL in the Xendit dashboard to `https://<public-api-host>/api/v1/webhooks/payments/xendit`. The callback verification token configured there must match `XENDIT_CALLBACK_TOKEN`. Localhost cannot receive provider callbacks; use a secure public development tunnel or deployed sandbox API. Memberships activate only after a validated provider callback, never from the browser redirect.

Xendit refunds are not enabled in the app. Do not issue a gateway refund until a provider refund and ledger-reconciliation workflow is implemented. Cash refunds remain on the existing staff approval workflow.

See [docs/XENDIT_PAYMENT_AUDIT.md](docs/XENDIT_PAYMENT_AUDIT.md) for the current audit findings, test evidence, and sandbox/production limitations.

## Verification

```powershell
npm run test
npm run build
npm run lint
```

These checks do not replace integration, security, accessibility, or production-readiness testing.
