# Security Engineering

## Baseline
- Threat-model sensitive workflows, actors, assets, trust boundaries, and abuse cases.
- Use least privilege and deny by default.
- Authenticate identity and authorize every protected server-side action.
- Validate and normalize untrusted input at boundaries.
- Use parameterized database operations and context-appropriate output encoding.
- Store passwords with a current, suitable password-hashing algorithm; never reversible encryption.
- Keep secrets in environment/secret management, not source control or logs.
- Use secure session/token handling, rate limiting, and safe error messages.
- Apply CSRF protections where relevant, secure cookie settings, and CORS narrowly.
- Protect file uploads, webhooks, payment callbacks, and administrative endpoints.
- Minimize personal data; define retention, access, and deletion rules.
- Keep dependencies patched and review supply-chain risk.
- Log security-relevant events without credentials or unnecessary sensitive content.

## Payments
Use a reputable provider's official integration and current documentation. Never store raw card data unless explicitly designed and certified for that responsibility. Verify webhook signatures, use idempotency, validate amount/currency/order status server-side, and reconcile asynchronous outcomes. Do not mark an order paid from a client-side redirect alone.

## Verification
Test authorization boundaries, invalid input, replay/idempotency, rate limits, error handling, secrets exposure, and relevant abuse cases. A checklist does not replace a threat model or professional review.
