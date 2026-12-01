# 05 — API and Permissions

## API conventions
Base path: `/api/v1`.

Use JSON request/response bodies. Apply authentication, validation, authorization, rate limiting, and consistent error handling.

Example error:
```json
{
  "success": false,
  "message": "Membership has expired.",
  "code": "MEMBERSHIP_EXPIRED"
}
```

## Endpoint groups
| Module | Example endpoints |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email` |
| Current user | `GET /users/me`, `PATCH /users/me`, `POST /users/me/password` |
| Members | `GET /members`, `POST /members`, `GET /members/:id`, `PATCH /members/:id` |
| Plans | `GET /membership-plans`, `POST /membership-plans`, `PATCH /membership-plans/:id` |
| Memberships | `GET /memberships`, `POST /memberships/purchases`, `POST /memberships/:id/renew`, `POST /memberships/:id/suspend` |
| Payments | `POST /payments`, `GET /payments`, `GET /payments/:id`, `POST /payments/:id/verify` |
| Webhooks | `POST /webhooks/payments/:provider` |
| Refunds | `POST /payments/:id/refunds`, `GET /refunds` |
| Attendance | `POST /attendance/qr/issue`, `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /attendance` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read` |
| Reports | `GET /reports/revenue`, `/reports/attendance`, `/reports/memberships` |
| Staff | `GET /staff`, `POST /staff`, `PATCH /staff/:id/role` |
| Audit | `GET /audit-logs` |

These are planning endpoint groups, not final API contracts. Request schemas and exact permission requirements must be specified before implementation.

## Permission matrix
Legend: Full = unrestricted within policy; Limited = explicitly scoped actions; None = no access.

| Capability | Owner | Manager | Receptionist | Trainer | Member |
|---|---|---|---|---|---|
| Business dashboard | Full | Full | Limited | None | None |
| Manage members | Full | Full | Limited | Assigned/read-limited | None |
| Manage plans | Full | Limited | None | None | None |
| Verify payments | Full | Limited | Limited | None | None |
| Issue refunds | Full | None | None | None | None |
| Check-in operations | Full | Full | Full | None | None |
| Reports | Full | Full | Limited | None | Own history only |
| Manage staff/roles | Full | Limited if delegated | None | None | None |
| Own account | Full | Full | Full | Full | Full |
| Own membership | N/A | N/A | N/A | N/A | Full |

## Authorization rules
- Enforce authorization in server middleware/service logic.
- Validate resource ownership for member endpoints.
- A member can only access their own profile, payments, memberships, notifications, and attendance.
- A trainer can only access assigned member details needed for training.
- Managers cannot access owner-only financial configuration or role escalation.
- Receptionist permissions must be individually explicit.
- Sensitive actions require reason capture and audit event.
- Never trust role, member ID, amount, price, or membership status sent by the browser without server validation.
