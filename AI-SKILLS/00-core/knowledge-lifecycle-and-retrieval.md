# Knowledge Lifecycle and Retrieval

## Retrieval
1. Classify the task and affected subsystem.
2. Search the skill index using task keywords and failure symptoms.
3. Read the smallest relevant set of approved skills.
4. Read project context only for the active project.
5. Verify version/status and conflicts before applying guidance.
6. Record missing knowledge only if it materially affected the task.

## Knowledge lifecycle
**Observe → Capture Evidence → Generalize → Deduplicate → Conflict Check → Draft → Validate → Test → Approve → Version → Reuse → Monitor**

### Evidence quality
Record the observed behavior, environment, reproduction steps, relevant artifacts, and limitations. Redact secrets and sensitive values. Distinguish direct evidence from inference.

### Generalization
A lesson is reusable only when the underlying cause or principle plausibly applies beyond one instance. Keep project-specific exceptions in project context. Do not promote a one-off workaround as a universal rule.

### Promotion
Candidates remain candidates until a designated human approves them. Promotion includes metadata, test evidence, version update, changelog entry, and rollback plan.

### Monitoring and retirement
Review skills when tools, frameworks, dependencies, security advisories, architecture, or requirements change. Mark superseded skills as deprecated and preserve the old version in the archive.
