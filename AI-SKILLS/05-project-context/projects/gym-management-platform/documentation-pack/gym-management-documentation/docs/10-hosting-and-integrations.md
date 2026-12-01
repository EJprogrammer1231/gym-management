# 10 — Hosting and Integrations

## Initial hosting targets
| Component | Candidate | Notes |
|---|---|---|
| Frontend | Vercel | Free tier may be suitable for development/prototype |
| Backend API | Render | Free services may sleep; production should use reliable always-on hosting |
| Database | MongoDB Atlas | Free tier for development; production needs appropriate backup/availability |
| Media | Cloudinary | Use only for profile/media assets; review limits and privacy |
| Email | Resend or equivalent | Verify domain, deliverability, quotas, and costs |
| Payments | Xendit candidate; Maya alternative | Merchant onboarding and sandbox verification required |

## Payment provider evaluation
Xendit is the preferred initial candidate to evaluate, not a confirmed integration. Compare it with Maya Checkout using current official documentation and actual merchant onboarding.

Before selection, verify:
- GCash and Maya channel availability for the intended merchant account.
- Card and QRPh support if required.
- Sandbox coverage for each channel.
- Webhook authentication/signature verification.
- Webhook retry behavior and event identifiers.
- Refund support by payment method.
- Settlement timing and reconciliation reports.
- Transaction fees, taxes, and any fixed processing fees.
- Merchant eligibility and required business documents.
- Support and dispute handling.

Do not copy pricing from an old source into a final budget. Record the date and source of any quoted fee and confirm it with the provider.

## Provider adapter
Create a provider-independent interface conceptually supporting:
- `createCheckout(payment)`
- `verifyWebhook(request)`
- `fetchPayment(providerReference)`
- `requestRefund(payment, amount, reason)`
- `normalizeProviderStatus(event)`

Provider-specific implementation remains inside its adapter. Payment business rules remain in the application payment service.

## Development vs production
Development:
- Sandbox credentials.
- Isolated test database.
- Test email recipients.
- Fake/test member records clearly identified.
- No real charges.

Production:
- Approved merchant account and live credentials.
- Always-on backend.
- Production database tier and backup plan.
- Domain and HTTPS.
- Verified email sender domain.
- Monitoring, alerts, and log retention.
- Access-controlled secret management.
- Tested recovery and rollback.

## Cost principles
Use free tiers only where appropriate for development. Do not promise zero-cost production. Calculate expected monthly hosting, email, storage, payment processing, domain, monitoring, and backup costs before launch.
