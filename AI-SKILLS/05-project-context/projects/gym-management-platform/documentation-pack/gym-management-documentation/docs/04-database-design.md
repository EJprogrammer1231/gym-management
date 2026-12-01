# 04 — MongoDB Database Design

## Proposed collections
| Collection | Purpose |
|---|---|
| `branches` | Branch identity and configuration |
| `users` | Authentication identity, role, account status |
| `members` | Member-specific profile and member number |
| `staffProfiles` | Staff-specific data and assignments |
| `membershipPlans` | Current plan catalogue |
| `memberships` | Purchased membership instance and lifecycle |
| `payments` | Financial transactions |
| `paymentEvents` | Raw/normalized provider webhook event metadata |
| `refunds` | Refund requests and outcomes |
| `attendance` | Check-in sessions |
| `notifications` | In-app notification records |
| `announcements` | Gym announcements |
| `auditLogs` | Sensitive activity history |
| `sessions` | Server-side sessions, if session storage is MongoDB |

## Relationship overview
![Database relationships](../assets/system-architecture.png)

- A branch owns users and plans.
- A user may have a member profile or staff profile.
- A member can have many memberships.
- Each membership references the plan and stores a snapshot of sold terms.
- A membership can have one or more payment attempts/transactions as business rules require.
- A payment can have provider events and refund records.
- A member can have many attendance sessions and notifications.
- Staff/user actions generate audit events.

## Important field groups
### User
- `_id`
- `emailNormalized`
- `passwordHash`
- `role`
- `accountStatus`
- `emailVerifiedAt`
- `branchId`
- `createdAt`, `updatedAt`

### Member
- `_id`
- `userId`
- `memberNumber`
- `firstName`, `lastName`
- `phone` (only if required)
- `profileImage`
- `branchId`
- `createdAt`, `updatedAt`

### Membership plan
- `_id`
- `branchId`
- `name`
- `type`
- `priceMinor` (integer in smallest currency unit; PHP amounts should avoid floating-point arithmetic)
- `currency: PHP`
- `duration` and duration unit, or explicit lifetime type
- `benefits`, `restrictions`, `accessRules`
- `renewalPolicy`
- `isEnabled`
- `createdAt`, `updatedAt`

### Membership
- `_id`
- `branchId`
- `memberId`
- `planId`
- `planSnapshot` (name, price, duration, benefits/terms at sale)
- `status`
- `startsAt`, `expiresAt` (store instants in UTC; interpret business dates in Asia/Manila)
- `activatedAt`, `suspendedAt`, `endedAt`
- `createdAt`, `updatedAt`

### Payment
- `_id`
- `branchId`
- `memberId`
- `membershipId` or purchase reference
- `provider`
- `providerReference`
- `paymentMethod`
- `amountMinor`
- `currency`
- `status`
- `idempotencyKey`
- `verifiedAt`
- `createdAt`, `updatedAt`

### Attendance
- `_id`
- `branchId`
- `memberId`
- `membershipId`
- `checkedInAt`
- `checkedOutAt`
- `source` (QR/manual)
- `recordedByUserId`
- `status`

### Audit log
- `_id`
- `branchId`
- `actorUserId`
- `actorRole`
- `action`
- `resourceType`
- `resourceId`
- `reason`
- `before` / `after` where safe and useful
- `requestId`
- `createdAt`

## Index recommendations
- `users.emailNormalized`: unique.
- `members.memberNumber`: unique.
- `members.userId`: unique.
- `memberships.memberId + status`.
- `memberships.branchId + status + expiresAt`.
- `payments.provider + providerReference`: unique when provider reference exists.
- `payments.idempotencyKey`: unique in an appropriate tenant/operation scope.
- `attendance.memberId + checkedInAt`.
- Partial unique index for one active attendance session per member/branch, if supported by the chosen schema design.
- `notifications.userId + readAt + createdAt`.
- `auditLogs.branchId + createdAt`.

## Immutability and corrections
- Preserve payment amount, currency, provider reference, and original transaction identity.
- Preserve plan snapshot on a purchased membership.
- Do not silently delete financial records.
- Corrections should use explicit adjustment/refund records and audit events.
- User profile data can be edited with audit controls where sensitive.
- Plan catalogue can change; historical plan snapshots must not.
- Audit events should be append-only from application interfaces.

## Date and money handling
- Store timestamps as UTC instants.
- Apply Asia/Manila when calculating business calendar dates and reporting boundaries.
- Use integer minor units for currency calculations; never rely on binary floating-point for money.
- Explicitly define monthly anniversary behavior for dates near month-end before coding.
