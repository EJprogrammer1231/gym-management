# 03 — System Architecture

![System architecture](../assets/system-architecture.png)

## Architecture choice
Use a modular monolith with independently deployable client and server applications in one Git repository. This is easier to build, test, deploy, and debug than microservices at the planned initial scale.

## Logical layers
1. Client applications — member portal, admin portal, reception interface.
2. REST API — authentication, request validation, authorization, rate limiting, error mapping.
3. Business modules — users, members, plans, memberships, payments, attendance, notifications, reports, audit.
4. Persistence — MongoDB collections and indexes.
5. External integrations — payment gateway, email provider, Cloudinary.

## Backend module responsibilities
- `auth`: registration, login, verification, sessions, password reset.
- `users`: credentials, roles, account status.
- `members`: member profile and member number.
- `staff`: staff profile and assignments.
- `branches`: branch identity/configuration; one initial branch.
- `membership-plans`: product definitions and plan lifecycle.
- `memberships`: purchased membership instances and lifecycle.
- `payments`: payment intent/transaction state and provider adapter.
- `refunds`: refund request and provider outcome.
- `attendance`: QR issuance, validation, check-in/out.
- `notifications`: in-app/email delivery and preferences.
- `announcements`: gym-wide/member announcements.
- `reports`: read models and exports.
- `audit-logs`: append-only activity events.

## Frontend feature areas
- Authentication.
- Member dashboard.
- Plan catalogue and checkout.
- Payment history and receipts.
- Digital membership card.
- Attendance history.
- Notifications and profile.
- Admin dashboard.
- Member/staff/plan/payment management.
- Attendance desk.
- Reports and settings.

## Repository layout
```text
gym-management-system/
├── client/
│   ├── public/
│   └── src/
│       ├── app/
│       ├── assets/
│       ├── components/{ui,layout,shared}/
│       ├── features/{auth,members,memberships,payments,attendance,notifications,reports}/
│       ├── hooks/
│       ├── services/
│       ├── utils/
│       └── main.jsx
├── server/
│   └── src/
│       ├── config/
│       ├── middleware/
│       ├── modules/
│       ├── services/{payment-providers,email,jobs}/
│       ├── utils/
│       ├── app.js
│       └── server.js
├── docs/
├── tests/
├── .gitignore
└── README.md
```

## Coding conventions
- Controllers are thin; business rules live in service/domain functions.
- Validate input at the API boundary.
- Use centralized error handling.
- Keep provider-specific code behind adapters.
- Avoid giant React components; split by feature and responsibility.
- Keep secrets out of frontend environment variables.
- Do not introduce microservices or abstractions without a demonstrated need.
- Use API version prefix `/api/v1`.

## Suggested client state strategy
Use server-state caching for API data and local component state for transient UI state. Choose a library only after the implementation plan confirms the need; do not add dependencies gratuitously.

## Background jobs
Use a worker process or managed scheduler for expiry reminders, email retries, and other delayed work. Make jobs idempotent. Use an outbox pattern for critical events that must not be lost between a database transaction and notification delivery.
