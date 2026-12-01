# MongoDB Adapter

- Define document ownership, schema validation, indexes, and data lifecycle.
- Use unique indexes for invariants that must hold under concurrency.
- Avoid check-then-write race conditions; use atomic operations or transactions where appropriate.
- Validate ObjectIds and input types; whitelist updateable fields.
- Design indexes from actual query patterns and verify with explain plans.
- Plan migrations, backup/restore, and rollback before destructive changes.
- Keep credentials out of source control and use least-privilege database users.
