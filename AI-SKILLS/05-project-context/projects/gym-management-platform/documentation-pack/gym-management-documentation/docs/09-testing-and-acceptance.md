# 09 — Testing and Acceptance

## Test layers
### Unit tests
- Membership start/end calculations.
- Calendar month and leap-year edge cases.
- PHP amount calculations.
- Plan snapshot creation.
- Payment state transition rules.
- Idempotency behavior.
- QR token signing/expiry.
- Permission policy functions.

### Integration tests
- Auth/session flows.
- Member and membership APIs.
- Payment webhook verification.
- Attendance validation.
- Notification persistence.
- Report query boundaries.
- Audit event creation.

### Security tests
- Each role against each restricted endpoint.
- Member resource ownership.
- Session expiry/invalidation.
- CSRF and CORS behavior.
- Rate limiting.
- Invalid webhook signature.
- Duplicate/replayed webhook.
- QR replay/expiry.
- Input validation and upload restrictions.

### End-to-end tests
1. Member registers and verifies email.
2. Member purchases a plan and pays in sandbox.
3. Verified webhook activates exactly one membership.
4. Member sees receipt and digital card.
5. Reception scans QR and valid member checks in.
6. Expired and suspended members are rejected.
7. Receptionist records cash payment under allowed permissions.
8. Unauthorized receptionist refund is denied.
9. Owner approves refund and audit record is created.
10. Revenue report reconciles with transaction records.

## Acceptance criteria
A feature is not complete because its UI exists. It must:
- Work end-to-end against the API/database.
- Validate input on the server.
- Enforce role and ownership permissions.
- Handle loading, empty, success, and error states.
- Have appropriate automated tests.
- Record audit events for sensitive actions.
- Avoid hardcoded production data.
- Be documented.

## Release gates
- Critical test suite passes.
- Payment and QR security tests pass.
- Backup/restore procedure is verified.
- Production environment variables are reviewed.
- Monitoring and error reporting are enabled.
- Production smoke tests pass.
- Rollback procedure is documented.
