# 01 — Project Overview

## Product vision
A centralized platform for operating a real gym business. Members can register, purchase and renew memberships, pay, view receipts, present a digital membership card, and review attendance. Authorized gym personnel manage membership products, members, payments, attendance, staff, notifications, and reports.

## Business model
- Initial deployment: one physical gym branch.
- Future: support multiple branches without implementing branch administration in the MVP.
- Initial planning capacity: up to 500 members and 10 staff accounts.
- Currency: Philippine Peso (PHP / ₱).
- Business timezone: Asia/Manila.
- Membership types: daily, monthly, quarterly, annual, lifetime, and owner-configured custom plans.

## Confirmed product principles
1. Complete business workflows matter more than feature count.
2. Payment verification is separate from the browser redirect.
3. Membership activation is a controlled business operation.
4. Historical financial and membership records must remain explainable.
5. Authorization is enforced by the backend.
6. The first release should be simple to operate and affordable to host.
7. Design for later growth without premature distributed architecture.

## Primary user journeys
### Member
Register → verify email → sign in → browse plans → choose plan → pay → payment verified → membership activated → receive receipt and QR card → check in at gym → view history.

### Receptionist
Sign in → find or register member → inspect membership status → scan QR or record manual check-in → record cash payment if permitted → view outcome.

### Owner
Sign in → review business metrics → configure plans → manage staff permissions → review transactions → authorize sensitive financial actions → inspect reports and audit history.

## Success measures for MVP
- Members can complete a purchase and receive activation only after verification.
- Staff can find members and record valid attendance.
- Expired/suspended memberships are rejected at check-in.
- Payment and revenue reports reconcile to stored transaction records.
- Staff permissions prevent unauthorized financial or account actions.
- Core workflows are usable on desktop, tablet, and mobile.
