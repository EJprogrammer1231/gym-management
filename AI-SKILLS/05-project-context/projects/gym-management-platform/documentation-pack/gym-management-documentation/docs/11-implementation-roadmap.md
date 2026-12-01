# 11 — Implementation Roadmap

Target: 8–12 weeks for one primary developer, subject to payment onboarding and scope.

| Period | Focus | Exit deliverable |
|---|---|---|
| Week 1 | Requirements, repo plan, architecture, schemas, API contracts | Approved foundation |
| Week 2 | Authentication, sessions, RBAC, audit foundation | Secure identity foundation |
| Weeks 3–4 | Members, plans, memberships, member dashboard, digital card | Working membership system |
| Weeks 5–6 | Cash/online payments, webhooks, verification, receipts, refunds | Verified payment workflow |
| Week 7 | QR and manual attendance | Gym access workflow |
| Week 8 | Admin dashboard, reports, staff management | Operational admin portal |
| Week 9 | In-app/email notifications and jobs | Notification system |
| Weeks 10–11 | Security, integration, E2E, responsive/accessibility testing | Tested release candidate |
| Week 12 | Deployment, monitoring, backups, smoke tests, documentation | Production-ready release candidate |

## Approval gates
1. Planning approval — requirements, scope, workflows, architecture.
2. Repository/setup approval — folder structure, packages, GitHub, environments.
3. Foundation approval — authentication, database, RBAC.
4. Module approvals — each feature meets acceptance criteria.
5. Payment approval — provider, merchant account, sandbox/live readiness.
6. Production approval — security, backups, monitoring, recovery, smoke tests.

## Delivery discipline
- Build one complete vertical workflow at a time.
- Keep pull requests focused.
- Run tests before merging.
- Update documentation with approved changes.
- Do not move to the next phase with unresolved critical security/business-rule defects.
- Treat the schedule as an estimate, not a guarantee.
