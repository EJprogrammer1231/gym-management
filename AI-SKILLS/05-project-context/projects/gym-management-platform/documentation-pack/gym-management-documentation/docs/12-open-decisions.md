# 12 — Open Decisions and Assumptions

## Recommended defaults awaiting explicit business confirmation
1. Renewal before expiry: append new validity after the current paid period.
2. Renewal after expiry: new validity starts from verified activation/effective date.
3. Monthly duration: calendar-month anniversary, with explicit month-end handling.
4. Daily pass: define exact access window and whether it ends at closing time or 24 hours after activation.
5. Lifetime: define whether this means lifetime of member, gym business, or another contractual period.
6. Refunds: owner-only authorization; define refund window and exceptions.
7. Check-out: decide whether check-out is mandatory or attendance is a visit record only.
8. Suspension: require reason; define whether expiry clock pauses (recommended: no, unless an approved freeze policy exists).
9. Cash payments: receptionist may record; define whether manager/owner approval is required above a threshold.
10. Member registration: decide whether phone number is mandatory.
11. Email provider: select after sender/domain and deliverability review.
12. Payment provider: confirm Xendit vs Maya after merchant and sandbox verification.

## Payment provider decision checklist
- Can the gym's legal/business entity onboard?
- Are GCash, Maya, cards, and QRPh needed on day one?
- Are those methods available in sandbox?
- Are webhooks authenticated and retry-safe?
- Are refunds available for each method?
- What are the actual merchant fees and settlement timing?
- What documents and compliance steps are required?

## Assumptions
- One physical branch and one reception desk initially.
- Members may self-register.
- Staff may create a member account manually.
- Owner controls pricing and sensitive financial settings.
- No automatic recurring card billing in MVP.
- Online payment activation requires verified gateway confirmation.
- All times are stored as UTC instants and interpreted in Asia/Manila for business dates.

## Blocking decisions before production
- Legal business identity and merchant onboarding.
- Final payment provider and live methods.
- Privacy notice, terms, refund/cancellation policy.
- Exact membership expiry/renewal/lifetime wording.
- Hosting tier and backup/recovery plan.
