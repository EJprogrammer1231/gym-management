# 07 — Security and Privacy

## Security baseline
- Argon2 or bcrypt password hashing with appropriate work factor.
- Secure HTTP-only cookies for browser sessions.
- `Secure` cookies in production and appropriate `SameSite` policy.
- CSRF protection for cookie-authenticated state-changing requests.
- Strict CORS allowlist.
- HTTPS only in production.
- Server-side RBAC on every protected endpoint.
- Rate limits for login, password reset, verification, and sensitive APIs.
- Request body size limits.
- Input validation, normalization, and safe output handling.
- Centralized errors without stack traces to clients.
- Validate environment variables at startup.
- Keep secrets out of source control, frontend bundles, logs, and documentation.
- Least-privilege database credentials.
- Dependency update and vulnerability review.
- Database backup and restore tests.
- File upload type/size/content restrictions.
- Data minimization, retention, and safe deletion rules.

## Payment security
- Never store raw card numbers, CVV, or card authentication secrets.
- Use hosted checkout/provider tokenization where available.
- Verify webhook authenticity using the provider's documented method.
- Validate amount, currency, reference, expected payment state, and merchant account.
- Use idempotency and replay protection.
- Treat screenshots as manual evidence only, never machine-verified payment.
- Log administrative payment approvals and refunds.
- Keep provider credentials server-side.

## QR security
- Signed tokens with short expiry.
- Include only opaque member/session identifiers.
- Validate signature, expiry, audience/purpose, and membership status server-side.
- Prevent replay and duplicate active check-ins.
- Consider rate limits and anomaly monitoring.
- Never treat QR contents alone as proof of an active membership.

## Threat model
| Threat | Mitigation |
|---|---|
| Unauthorized admin action | Server-side RBAC, least privilege, audit logs |
| Credential stuffing | Rate limiting, monitoring, secure password storage |
| Session theft | Secure cookies, expiry, invalidation, HTTPS |
| CSRF | CSRF token/origin protections |
| Forged webhook | Provider signature/authentication verification |
| Duplicate webhook | Idempotency and event deduplication |
| Wrong amount/currency | Server-side expected amount/currency validation |
| QR screenshot replay | Short-lived signed tokens and replay checks |
| Data exposure | Resource ownership checks and data minimization |
| Malicious upload | File restrictions and safe storage |
| Financial tampering | Append-oriented records, adjustments, audit trail |
| Data loss | Backups, restore tests, recovery runbook |

## Privacy considerations
Collect only information required for membership operations. Restrict staff access to personal data. Define retention periods for accounts, attendance, payments, and audit records. Provide a process for access/correction/deletion requests while respecting lawful financial record retention obligations. Obtain appropriate legal/privacy review before production use in the Philippines.
