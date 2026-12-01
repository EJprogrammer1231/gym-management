# 02 — Requirements and Scope

## Roles
| Role | Responsibilities |
|---|---|
| Owner | Full system control, staff/role management, financial settings, payment verification/refunds, reports, audit logs |
| Manager | Daily operations, members, membership status, operational reports; limited financial authority |
| Receptionist | Member registration/lookup, check-ins, cash payment recording, permitted membership operations |
| Trainer | Assigned members and training-related information only |
| Member | Own profile, membership, purchases, payment history, receipts, attendance, QR card, notifications |

## MVP — Must have
### Authentication
- Member registration, email verification, login/logout.
- Forgot/reset password.
- Session security and account suspension.
- Rate limiting and brute-force protections.

### Members and staff
- Create, search, filter, view, edit member profiles.
- Staff account management and role assignment.
- Member payment, membership, and attendance history.
- Suspend/reactivate with reason and audit record.

### Membership plans
- Daily, monthly, quarterly, annual, lifetime, and custom plans.
- Price, duration, benefits, restrictions, access rules, renewal policy, enabled/disabled state.
- Purchase snapshot preserves the terms at time of sale.
- Lifetime membership must not create recurring charges.

### Membership lifecycle
- Plan selection and purchase summary.
- Pending purchase until payment is verified.
- Activation, expiry, renewal, suspension, cancellation.
- Remaining-days display and correct calendar calculations.
- Renewal before expiry should preserve remaining paid time according to the approved renewal policy.

### Payments
- Cash, GCash, Maya, and cards only where supported by the chosen merchant gateway.
- Sandbox during development.
- Webhook authenticity and transaction verification.
- Amount/currency/reference validation.
- Idempotency and replay protection.
- Pending, verified, failed, refunded, cancelled states.
- Refund records, receipts, transaction history, exports.
- No raw card data storage.
- Screenshots may be reviewed manually but cannot automatically activate a membership.

### Dashboards and reports
- Member: current membership, expiry, remaining days, payment status, attendance, renewal, announcements, signed QR card.
- Admin: member counts, active/expired/expiring memberships, revenue, outstanding payments, registrations, daily attendance, plan sales.
- Dashboard figures must come from database queries, not hardcoded constants.
- Daily/monthly boundaries must use Asia/Manila business time.

### Attendance
- Signed QR check-in and optional check-out.
- Manual receptionist check-in.
- Reject expired/suspended membership.
- Prevent duplicate active check-ins.
- Record timestamp, member, source, and staff actor where applicable.
- Daily attendance and visit-frequency reporting.

### Notifications
- In-app and email.
- Payment success/failure, activation, suspension, expiration reminders, announcements.
- Read/unread status, retry handling, deduplication.
- Reminders default to 7, 3, and 1 day before expiry.

### Audit and reports
- Daily/monthly revenue, outstanding balances, plan sales, attendance, active/expired/expiring memberships.
- Date filtering and practical export.
- Audit trail for financial, role, membership, and administrative changes.

## Phase 2
Trainer management, assigned members, personal training appointments, group classes, freeze/extension requests, discounts, advanced financial reporting, expanded audit workflows.

## Phase 3
Multiple branches, recurring billing, equipment inventory/maintenance, workout tracking, mobile application, access-control integrations, advanced analytics, accounting integrations.

## Explicit MVP exclusions
No native mobile app, biometric attendance, AI workout advice, trainer payroll, complex accounting, equipment maintenance, or automatic recurring card billing.

## Requirements classification
- Confirmed: all approved scope and defaults in this document.
- Assumption: reasonable operational defaults that still need owner confirmation.
- Open: provider onboarding, final renewal policy, refund policy details, check-out requirement, and exact lifetime terms.
