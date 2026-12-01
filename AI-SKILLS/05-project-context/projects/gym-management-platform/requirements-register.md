# Gym Management Platform Requirements Register

| ID | Requirement | Actor | Priority | Status | Acceptance criteria | Dependencies | Source/approver |
|---|---|---|---|---|---|---|---|
| GYM-001 | Register and authenticate members securely | Member | Must | In progress | Registration, email verification, login, logout, password reset, and server-side sessions are implemented; SMTP setup and integration tests remain | Email provider | Planning brief |
| GYM-002 | Enforce owner, manager, receptionist, trainer, and member roles | All roles | Must | In progress | API role guards exist; systematic authorization tests and trainer tools remain | GYM-001 | Planning brief |
| GYM-003 | Manage member profiles and membership status | Receptionist/Manager/Owner | Must | In progress | Search, invitations, profile reads, and status operations exist; edit and full history workflows need completion and tests | GYM-001, GYM-002 | Planning brief |
| GYM-004 | Create and manage membership plans | Owner/Manager | Must | In progress | Plan creation and catalog exist; plan editing, deactivation UI, and acceptance tests remain | GYM-002 | Planning brief |
| GYM-005 | Purchase and renew memberships | Member | Must | In progress | Member cash requests and Xendit hosted invoice checkout are implemented; sandbox callback/expiry end-to-end verification remains | GYM-004, GYM-006 | Planning brief |
| GYM-006 | Record and verify payment transactions | Member/Receptionist/Owner | Must | In progress | Cash verification and Xendit hosted checkout/webhook settlement create idempotent payment, membership activation, audit, and receipt records; sandbox end-to-end testing, fees/settlement reconciliation, and automated gateway refunds remain | GYM-005 | Planning brief |
| GYM-007 | Provide a current member dashboard | Member | Must | In progress | Profile, membership, plans, announcements, and QR are shown; payment/attendance history and complete renewal UX remain | GYM-003, GYM-004, GYM-006 | Planning brief |
| GYM-008 | Provide admin operational dashboard | Owner/Manager/Receptionist | Must | In progress | Database-backed summary metrics are implemented; role-specific visibility and acceptance tests remain | GYM-003, GYM-006, GYM-010 | Planning brief |
| GYM-009 | Process signed QR check-in | Member/Receptionist | Must | In progress | Short-lived, signed, replay-protected QR and manual check-in are implemented; end-to-end and expiry tests remain | GYM-003, GYM-004 | Planning brief |
| GYM-010 | Record attendance history and reports | Receptionist/Manager/Owner | Must | In progress | Attendance listing and summary reports exist; filters, checkout workflow, and acceptance tests remain | GYM-009 | Planning brief |
| GYM-011 | Generate and maintain digital receipts | Member/Receptionist/Owner | Must | In progress | Verified payments create receipt records and a protected read endpoint; member-facing receipt UX and tests remain | GYM-006 | Planning brief |
| GYM-012 | Send in-app and email notifications | Member/Staff | Must | In progress | In-app notifications and SMTP account links exist; event-driven payment/expiration email delivery and retries remain | GYM-001, GYM-005, GYM-006 | Planning brief |
| GYM-013 | Produce basic revenue and membership reports | Owner/Manager | Must | In progress | Revenue, attendance, and dashboard queries exist; plan-sales reports, filtering, and reconciliation tests remain | GYM-006, GYM-008 | Planning brief |
| GYM-014 | Select a payment gateway | Project owner | Must | In progress | Xendit selected; merchant channels, callback URL/token, fee/settlement handling, and sandbox transaction verification remain | Project budget and account | User selection |
| GYM-015 | Support automatic recurring billing | Member | Could | Out of Scope | Deferred; no automatic recurring charge exists in the MVP | GYM-006 | Planning brief |
| GYM-016 | Support trainer scheduling | Trainer/Member | Could | Out of Scope | Deferred to Phase 2 | GYM-002, GYM-003 | Planning brief |
| GYM-017 | Support fitness classes and equipment | Manager/Receptionist | Could | Out of Scope | Deferred to Phase 2 or 3 | GYM-002 | Planning brief |
| GYM-018 | Support multiple branches | Owner | Could | Out of Scope | Deferred until single-branch MVP and branch requirements are proven | GYM-002 | Planning brief |

Implementation status reflects the current code and basic automated tests. Xendit behavior is mock-tested only; no sandbox transaction or callback has been run. “In progress” does not imply production readiness.
