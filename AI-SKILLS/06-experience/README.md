# MOPA Persistent Experience

This directory is the file-backed learning pipeline for lessons observed by MOPA or other AI agents. It is not a model-training dataset and does not automatically collect chat histories. An agent must have access to this directory and explicitly write a sanitized record for knowledge to persist.

## Record a lesson

1. Create one Markdown record per useful observation in `inbox/`, named `YYYY-MM-DD-short-description.md`.
2. Use `../11-templates/experience-record-template.md`. Record the task, evidence and its source, environment, verified resolution, checks, applicability, and limits.
3. Mark unknown causes as suspected. Do not present agent-generated output as fact until checked against code, tests, or authoritative sources.
4. Remove secrets and personal/customer data. Prefer references to evidence over copied logs or conversation transcripts.
5. Leave new records in `inbox/`. They are unreviewed and must not be used as approved policy.

## Propose and promote reusable knowledge

- Move a lesson into `candidates/` only after generalizing it beyond one task and checking for duplicates or conflicts.
- Include a validation plan and limitations. Keep project-specific lessons in the matching project context.
- Promotion into approved shared skills requires the human approval, version, changelog, and rollback steps in `../08-governance/skill-promotion-and-versioning.md`.
- Keep rejected or superseded records traceable in their designated folders; do not silently overwrite approved guidance.

## Sharing limits

Agents can share these records only if they can access the same working directory or a synchronized copy. Commit/sync behavior, agent permissions, and cloud-session visibility depend on the host environment and are not provided by these Markdown files.
