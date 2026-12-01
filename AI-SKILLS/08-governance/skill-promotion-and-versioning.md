# Skill Promotion and Versioning

## Promotion gates
1. Evidence exists and is sanitized.
2. Lesson is generalized appropriately.
3. Duplicate and conflict checks are complete.
4. Technical/security review is complete.
5. Relevant tests or examples are validated.
6. A human approver explicitly approves.
7. Version, changelog, and rollback path are recorded.
8. Skill index is updated.

## Versioning
Use semantic versioning where meaningful: major for incompatible policy changes, minor for backward-compatible capability additions, patch for clarifications/fixes. Record dates and rationale. Preserve prior approved versions in `12-archive/` before replacing them. Never silently overwrite an approved skill.
