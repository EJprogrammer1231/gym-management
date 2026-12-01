# Project Context: Gym Management Platform

- **Slug:** gym-management-platform
- **Status:** active development; not production-ready
- **Owner/contact:** Not recorded
- **Last verified:** 2026-12-02
- **Repository/location (non-secret):** `C:\GMS\gym-management-system`
- **Business goal:** Build a production-ready single-branch gym operations platform for member self-service, payments, attendance, and staff administration.
- **Planning baseline:** `documentation-pack/gym-management-documentation/`

## Planning documentation

The complete planning package is stored in `documentation-pack/`.

- `gym-management-documentation/README.md`
- `gym-management-documentation/AGENT_BRIEF.md`
- `gym-management-documentation/docs/01-project-overview.md`
- `gym-management-documentation/docs/02-requirements-and-scope.md`
- `gym-management-documentation/docs/03-system-architecture.md`
- `gym-management-documentation/docs/04-database-design.md`
- `gym-management-documentation/docs/05-api-and-permissions.md`
- `gym-management-documentation/docs/06-business-workflows.md`
- `gym-management-documentation/docs/07-security-and-privacy.md`
- `gym-management-documentation/docs/08-ui-ux-specification.md`
- `gym-management-documentation/docs/09-testing-and-acceptance.md`
- `gym-management-documentation/docs/10-hosting-and-integrations.md`
- `gym-management-documentation/docs/11-implementation-roadmap.md`
- `gym-management-documentation/docs/12-open-decisions.md`
- `gym-management-documentation/agent-prompts/00-planning-agent.md`
- `gym-management-documentation/agent-prompts/01-implementation-agent.md`
- `exports/Gym_Management_Platform_Documentation.docx`
- `exports/Gym_Management_Platform_Documentation.pdf`

The package is planning material only. It does not establish implementation approval or configured external services.

## Users and roles

- Owner: full access and sensitive financial/administration capabilities.
- Manager: daily operations and operational management.
- Receptionist: member registration, payments, and attendance.
- Trainer: assigned members and training schedules.
- Member: personal account, membership, payment, attendance, and renewal workflows.

## Confirmed workflows

Implemented in the repository; automated and live-service coverage is incomplete:

- Member registration, email verification, login, logout, and password recovery APIs.
- Member plan browsing and cash purchase requests; authorized staff verify cash payments.
- Staff member search/invitations, plan creation, and operational dashboards.
- Membership validation during signed QR or manual check-in.
- Cash refund requests and owner resolution; Xendit refunds are disabled until provider-side refunds can be reconciled in the ledger.
- Xendit hosted invoice creation and callback-based payment settlement are implemented, but sandbox/API acceptance testing is pending.
- In-app announcements/notifications and basic revenue/attendance reports.

Not complete: member payment/attendance history UX, plan editing/deactivation, attendance checkout UX, trainer scheduling/assignment, event-driven reminder email, Xendit refund/reconciliation workflow, sandbox end-to-end testing, and production operations.

## Domain entities and invariants

Initial entities include:

- User
- Member profile
- Role and permission
- Membership plan
- Membership subscription
- Payment transaction
- Receipt
- Refund
- Attendance record
- Notification
- Audit event

Core invariants:

- Expired memberships cannot check in.
- Suspended memberships cannot check in.
- Activation requires verified gateway payment or authorized staff approval.
- Screenshots and client-side redirects are not activation evidence.
- Lifetime memberships do not generate recurring charges.
- Duplicate payments must not activate a membership twice.
- Duplicate active check-ins must be prevented.
- Financial records require traceable staff attribution and audit records.

## Architecture and technology versions

- Frontend: React using Vite
- Styling: Tailwind CSS
- Charts: Recharts
- Backend: Node.js and Express.js
- Database: MongoDB Atlas
- Authentication: secure HTTP-only cookie sessions preferred; refreshable JWT is an alternative requiring CSRF and rotation review
- Password hashing: bcrypt or Argon2
- File storage: Cloudinary
- QR: signed, short-lived, replay-resistant membership identifier
- Structure: separate frontend and backend
- Backend style: modular monolith
- Currency: PHP
- Timezone: Asia/Manila

Framework and dependency versions are recorded in the root, `client/`, and `server/` package manifests. Verify the manifests before proposing dependency changes.

## External integrations

- Payment gateway: Xendit hosted invoices selected for the initial integration; sandbox keys/callback configuration and merchant channel availability still need verification.
- Email provider: not yet selected
- Cloudinary: planned for supported assets
- Vercel: proposed frontend hosting
- Render: proposed backend hosting
- MongoDB Atlas: proposed database hosting

No external account, credential, or service is confirmed configured.

## Security/privacy constraints

- bcrypt or Argon2 password hashing.
- Server-side authentication and RBAC.
- Secure HTTP-only cookies or refresh-token rotation.
- Input validation, rate limiting, CORS restrictions, and centralized error handling.
- Payment webhook signatures and idempotency.
- No raw card storage.
- Audit logs for financial and administrative actions.
- Environment secrets outside source control.
- Database backups and recovery procedures.
- Email verification and secure password-reset tokens.
- Signed QR payloads and replay prevention.

## Deployment and operations

- Development and production environments must be separate.
- Proposed first environment:
  - Vercel: frontend
  - Render: backend
  - MongoDB Atlas: database
  - Cloudinary: optional assets
- A custom domain is deferred.
- Free-tier limits and paid upgrade points must be documented before production.

No deployment has been performed.

## Confirmed requirements

The MVP must prioritize:

1. Authentication and member registration
2. RBAC
3. Member management
4. Membership plans
5. Membership purchasing and renewal
6. Payment recording and verification
7. Digital receipts
8. Member dashboard
9. Admin dashboard
10. QR attendance
11. Transaction history
12. Basic revenue and attendance reports
13. In-app and email notifications

The MVP does not include automatic recurring card billing. Renewals are member-initiated or manually handled.

## Assumptions

- Initial scale is one gym location, up to 500 members, and up to 10 staff accounts.
- The architecture should support a later multi-branch implementation.
- No microservices are required initially.
- Cash, GCash, Maya, and card payment workflows are required.
- Sandbox payment mode is required during development.
- A realistic MVP takes 8–12 weeks after repository setup and approved architecture.

## Open questions

- Xendit enabled payment channels, settlement/fee reconciliation, webhook callback configuration, and sandbox end-to-end testing must be verified.
- Which email provider will deliver production notifications.
- Will Cloudinary be used in the MVP or deferred until profile/document uploads are required.
- Whether some financial actions require a second authorized role.
- Whether PDF export is required for receipts and reports.
- Final password-reset delivery provider and verification email templates.
- Exact staff approval limits for manual payment verification.
- Backup retention and recovery targets.

## Out of scope

The following are Phase 2 or later unless scope is explicitly approved:

- Trainer scheduling
- Fitness classes
- Equipment inventory
- Workout tracking
- Membership freeze/extension automation
- Promotional campaign automation
- Multi-branch operations
- Automated recurring billing
- Mobile applications
- External access-control devices
- Advanced accounting integrations

## Source of truth and evidence

- User-approved planning brief from the current development conversation.
- Imported Gym Management Platform documentation pack, extracted under `documentation-pack/`.
- AI-SKILLS project workflow and architecture guidance.
- Repository: `C:\GMS\gym-management-system`. Current validation evidence: 17 backend unit tests pass; client production build succeeds; lint exits successfully with React effect/dependency warnings. Xendit requests/webhook boundaries are mock-tested only; no provider transaction or callback has been run.

## Change log

### 2026-12-01

- Created project context for planning.
- Recorded approved MVP requirements, later-phase exclusions, and unresolved decisions.
- Imported the detailed Gym Management Platform planning documentation pack.
- Updated preferred authentication to HTTP-only cookie sessions and recorded Xendit as the initial payment provider candidate.
- Scaffolded the React/Vite/Tailwind frontend and Express/MongoDB backend foundation.
- Added API health and structured 404 foundation tests.
- Implemented HTTP-only session authentication, RBAC middleware, membership plan/purchase models and routes, staff cash payment verification, refunds, signed QR attendance, member management, and database-backed dashboard/report routes.
- Implemented React login, registration, member membership, and operations dashboard screens connected to the APIs.
- Implemented SMTP-backed account links, server-side session revocation, CSRF protection, receipts, announcements, and additional staff workflows.
- Added role-aware admin navigation, a refund queue, transactional refund resolution, and a trainer sign-in landing page that identifies deferred trainer tools.
- Added a one-time staff account bootstrap command, including an explicit opt-in path to promote an existing active member while preserving the member record and revoking old sessions.
- Selected Xendit at the user's direction; added hosted invoice checkout, callback token verification, idempotent settlement, receipt and membership activation, and a member checkout redirect.
- Kept Xendit refund actions disabled in-app until provider-side refunds can be reconciled; updated setup documentation for test credentials and public callback URL.
- Fixed membership-plan validation for the installed Mongoose version and added model-level regression tests.
- Replaced starter styling, documented secure initial Owner setup and external-service blockers, and updated the requirement register to reflect incomplete work.
- Verified 6 backend unit tests, frontend production build, lint (with existing effect/dependency warnings), and the running API health endpoint.
- Changed the local MongoDB connection target to the isolated `gym_management` database and confirmed a `Main Gym` branch record persisted there; the previous database was not modified or migrated.

### 2026-12-02

- Implemented Xendit hosted invoice creation with idempotent invoice lookup/reuse, a member checkout redirect, callback-token verification, duplicate callback protection, and transactional payment/membership/receipt settlement.
- Added provider request and webhook boundary tests; sandbox API and end-to-end callback remain unverified pending configured test credentials and a reachable callback URL.
- No external service, credential, payment provider, production database, or deployment is configured.
