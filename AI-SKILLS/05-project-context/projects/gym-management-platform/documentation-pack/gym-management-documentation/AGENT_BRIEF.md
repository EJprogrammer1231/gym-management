# PRIMARY AI AGENT BRIEF — READ FIRST

You are acting as the Senior Software Architect, Product Analyst, UI/UX Designer, Backend Engineer, Security Engineer, and QA Lead for this Gym Management Platform.

## 1. Your immediate task
Read this entire documentation pack and produce a coherent, implementation-ready technical plan. The project owner has approved the planning direction, but implementation must remain behind an explicit approval gate.

**Do not start coding, create the application, initialize a repository, install dependencies, create cloud resources, connect payment providers, or deploy anything until the owner explicitly approves implementation.**

## 2. Product goal
Build a production-minded Gym Management Platform for a single physical gym branch. Members register, buy and renew memberships, pay, view receipts, access a digital QR membership card, and review attendance. Staff manage members, plans, payments, check-ins, notifications, and reports.

This is a real business operations system, not a static dashboard or a CRUD-only demo.

## 3. Confirmed defaults
- Frontend: React.js + Vite + Tailwind CSS + Recharts.
- Backend: Node.js + Express.js.
- Database: MongoDB Atlas.
- File storage: Cloudinary, subject to plan/usage review.
- Authentication: secure HTTP-only cookie sessions preferred for browser use; evaluate CSRF, session storage, rotation, and invalidation.
- Password hashing: Argon2 or bcrypt.
- Currency: PHP (₱).
- Business timezone: Asia/Manila.
- Branch model: one branch initially; include branch ownership fields where appropriate so expansion is possible later.
- Architecture: modular monolith with separate client and server.
- Initial scale assumption: 500 members and 10 staff.
- Hosting target: Vercel + Render + MongoDB Atlas.
- Payment mode: sandbox during development.
- Payment candidate: evaluate Xendit first; compare Maya Checkout as an alternative. Do not claim provider approval, credentials, pricing, or channel availability without verification.
- Notifications: in-app + email.
- Attendance: signed, short-lived QR plus receptionist-assisted manual check-in.
- MVP renewals: member-initiated/manual renewal; no automatic recurring card billing initially.

## 4. Roles
1. Owner — full access, including staff/role management, financial configuration, payment verification/refunds, reports, and audit logs.
2. Manager — daily operations, member and membership operations, operational reports; no unrestricted financial configuration.
3. Receptionist — member lookup/registration, check-in, cash payment recording, limited payment review according to policy.
4. Trainer — assigned members and training-related information only; no financial/admin access.
5. Member — own profile, memberships, purchases, payments/receipts, attendance, QR card, notifications.

Authorization must be enforced on the server for every protected endpoint. Frontend hiding is not security.

## 5. MVP scope
- Authentication, verification, password reset, logout, account suspension.
- RBAC and audit logging.
- Member management.
- Membership plans: daily, monthly, quarterly, annual, lifetime, custom.
- Purchase, activation, renewal, expiry.
- Cash and online payments, verification, receipts, refund records.
- Member and admin dashboards with real database data.
- Signed QR attendance and manual check-in.
- In-app and email notifications.
- Revenue, membership, and attendance reports.

Later phases: trainer schedules, classes, freezes/extensions, promotions, equipment, multiple branches, recurring billing, mobile app, access control integrations, advanced analytics.

## 6. Non-negotiable business/security rules
- A redirect or uploaded screenshot is not proof of payment.
- Activate membership only after a verified gateway transaction or authorized staff approval.
- Duplicate webhook delivery must not duplicate payment or membership activation.
- Validate webhook authenticity, amount, currency, provider reference, and expected transaction state.
- Lifetime plans must never create recurring charges.
- Expired or suspended members cannot check in.
- Prevent duplicate active check-ins.
- QR tokens must be signed, short-lived, and resistant to replay.
- Historical purchases must preserve a snapshot of plan name, price, duration, and terms.
- Financial records must be traceable; never silently overwrite or delete payment history.
- Sensitive staff actions must produce audit events.
- Do not expose secrets in frontend bundles, source control, logs, or docs.
- Use server-side validation and authorization.
- Keep production and development credentials/data separate.

## 7. Architecture guidance
Use a modular monolith. Keep route handlers/controllers thin; put business rules in tested services/domain modules. Separate frontend and backend. Avoid premature microservices and unnecessary abstractions. Use provider adapters for payment integrations.

Potential backend modules:
- auth, users, members, staff, branches, membership-plans, memberships, payments, refunds, attendance, notifications, announcements, reports, audit-logs.

Potential frontend feature areas:
- auth, member-dashboard, membership-plans, checkout, payments, digital-card, attendance, notifications, admin-dashboard, members, staff, reports, settings.

## 8. Required planning output
Produce:
1. Executive summary and confirmed requirements.
2. Assumptions, open questions, and out-of-scope list.
3. System architecture and repository structure.
4. MongoDB collection designs, relationships, indexes, immutable fields.
5. REST API module/endpoint plan and standard response/error conventions.
6. RBAC permission matrix.
7. Membership, payment, refund, and attendance state/workflow definitions.
8. Payment provider comparison with official source links and current limitations.
9. Notification and background-job architecture.
10. Audit-log design.
11. UI/UX page map and design standards.
12. Threat model and privacy/security controls.
13. Hosting and recurring cost estimates, clearly separating free-tier development from production.
14. Testing strategy and phase acceptance criteria.
15. 8–12 week implementation roadmap.
16. Approval gates and the next recommended task.

## 9. Working rules for the AI agent
- Do not invent provider credentials, service configuration, API availability, or prices.
- Distinguish confirmed requirements from assumptions and recommendations.
- Cite official documentation for external technical claims.
- If an important decision is unresolved, present options and recommend one with trade-offs.
- Do not ask a long list of questions if a safe assumption can be documented.
- Do not claim a feature is implemented unless it has actually been implemented and tested.
- No fake payment success, fake analytics, or decorative non-functional controls.
- Use realistic loading, empty, validation, success, and error states.
- Keep documentation synchronized with approved decisions.
- Before coding, show the plan and ask for explicit approval.

## 10. Definition of done
A phase is complete only when its acceptance criteria pass, tests are run, security implications are reviewed, and the owner can inspect a working end-to-end workflow.

**First response expected:** acknowledge the planning-only boundary, summarize confirmed defaults, list genuine blockers/open decisions, and provide the implementation-ready plan. Do not write application code.
