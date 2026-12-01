# 06 — Business Workflows

## Membership purchase and activation
![Membership and payment flow](../assets/membership-payment-flow.png)

1. Member selects an enabled plan.
2. Server loads the authoritative plan price and terms.
3. Server creates a pending purchase/payment record.
4. Payment service creates a provider checkout/payment request or cash payment workflow.
5. Member completes payment, or authorized staff records cash.
6. Gateway webhook is authenticated and validated, or staff approval is recorded.
7. Payment state transitions to verified.
8. Membership activation occurs exactly once.
9. System issues digital membership card/QR and receipt.
10. Notifications are queued.

The browser success redirect is informational only. It must not activate a membership.

## Payment lifecycle
![Payment lifecycle](../assets/payment-lifecycle.png)

Suggested states: pending, verified, failed, cancelled, refunded. Partial refunds and refund-pending states may be needed depending on provider support. Define transitions and allowed actors before implementation.

Webhook processing must:
- Authenticate signature or provider-defined verification mechanism.
- Deduplicate provider event IDs.
- Match provider reference to an expected internal payment.
- Verify amount and currency.
- Reject invalid/out-of-order state transitions.
- Store event processing outcome.
- Trigger membership activation only once after verified state.

## Membership lifecycle
Suggested states:
- Pending — purchase awaiting verification.
- Active — access allowed within valid date/time.
- Suspended — access blocked by authorized action.
- Expired — validity period ended.
- Cancelled — purchase/membership cancelled under policy.

Lifetime membership has no recurring charge. Define whether lifetime means lifetime of the member, business, or another contractual term in the gym's published terms.

## Renewal rules
- Renewal must be a new traceable purchase/payment.
- Renewal before current expiry should preserve remaining paid time if that is the approved policy.
- Renewal after expiry starts from the approved effective date.
- Never overwrite historical membership records.
- Define plan changes/proration separately; do not invent proration logic.

## QR attendance
![QR attendance flow](../assets/qr-attendance-flow.png)

1. Member presents a QR token.
2. Server validates signature, issuer, expiry, and intended use.
3. Server identifies member without exposing unnecessary personal information.
4. Server checks membership state and access window.
5. Server checks for an existing active attendance session.
6. Server creates a check-in record or rejects access with a clear reason.
7. Reception interface displays the result.
8. Check-out closes the session if check-out is enabled.

QR should be short-lived or rotated, signed, and protected against replay. Do not encode raw personal data or rely on a static member ID as authorization.

## Notifications
Trigger events include payment verified/failed, membership activated/suspended/expired, upcoming expiry, renewal, and announcements. Save in-app notifications and queue email delivery. Deduplicate by event and recipient. Retry transient delivery failures.

## Daily gym operation
- Receptionist signs in.
- Searches member or scans QR.
- Server validates current access rights.
- Staff records cash payment only through permitted workflow.
- Owner/manager reviews exceptions and daily reports.
- Sensitive changes generate audit events.
