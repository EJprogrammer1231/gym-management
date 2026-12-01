# System Design and Architecture

## Workflow
1. Identify users, business outcomes, scale, integrations, constraints, and non-functional requirements.
2. Map core entities, workflows, trust boundaries, and system responsibilities.
3. Compare architecture options against complexity, delivery time, reliability, security, maintainability, and cost.
4. Define module boundaries, API contracts, data ownership, error behavior, and observability.
5. Record important decisions as ADRs, including context, options, decision, consequences, and review triggers.
6. Validate the design against requirements and failure scenarios before implementation.

## Principles
- Start simple; add distributed components only for a demonstrated need.
- Keep business rules explicit and testable.
- Define ownership of data and invariants.
- Plan for failures, retries, idempotency, migrations, and recovery.
- Treat performance targets as measurable requirements.
- Avoid pretending a diagram or plan proves implementation.
