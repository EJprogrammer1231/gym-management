# 08 — UI/UX Specification

## Visual direction
- Premium, restrained dark admin interface.
- Clean and approachable member-facing experience.
- Neutral surfaces with one restrained accent palette.
- Strong typography hierarchy and consistent spacing.
- Avoid generic dashboard templates and excessive gradients.
- Desktop-first admin experience; mobile-first usability for members.
- Tablet-friendly reception check-in workflow.

## Member portal pages
1. Landing page — gym information, membership plans, sign-up.
2. Authentication — registration, login, verification, recovery.
3. Member dashboard — current membership and important actions.
4. Membership plans — benefits, duration, restrictions, pricing.
5. Checkout — order summary, terms, payment selection.
6. Payment history — statuses and receipts.
7. Digital membership card — member identity and QR.
8. Attendance history — visit records.
9. Notifications — payment/membership/announcement messages.
10. Profile settings — personal details and account security.

## Admin portal pages
1. Overview dashboard — KPIs and recent activity.
2. Member management — search, filters, profiles, status.
3. Membership plans — price, duration, terms, availability.
4. Membership records — purchases, renewals, expirations.
5. Payments — pending review, transactions, refunds.
6. QR attendance desk — scan, validate, manual check-in.
7. Staff management — accounts and roles.
8. Notifications/announcements — communication.
9. Reports — revenue, attendance, memberships.
10. Audit logs — sensitive activity history.
11. Gym settings — business profile and configuration.

## Interaction requirements
Every form must have validation and clear errors. Every asynchronous action must have loading, success, and failure feedback. Tables need useful filters, pagination, and empty states. Destructive or financial actions require confirmation and reason where appropriate. Use accessible keyboard focus, labels, contrast, and responsive navigation.

## Avoid
- Decorative buttons without behavior.
- Fake chart values in production.
- Hardcoded counts.
- Hidden authorization assumptions.
- Confusing status colors.
- Unclear payment states.
- Overloaded pages with unrelated controls.
