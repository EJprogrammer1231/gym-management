---
name: mopa-brain
description: Use MOPA's shared, file-backed memory to retrieve project knowledge, learn from completed agent work, and safely record reusable engineering experience.
---

# MOPA Brain

Use the AI-SKILLS package as reviewable, persistent memory shared by agents that can access the same files. This is a knowledge workflow, not model training: it cannot read another agent's private chat history or retain a lesson unless an authorized agent writes it to the shared files.

## When to use

- Before work that may depend on prior project decisions, known failures, or approved practices.
- After work that produced a verified, reusable lesson.
- When comparing, deduplicating, or proposing a lesson learned by another AI agent.

## Retrieve relevant knowledge

1. Locate the `AI-SKILLS` package root (the directory containing `MASTER-PROMPT.md`).
2. Read `MASTER-PROMPT.md` and `09-shared-knowledge/skill-index.md` when they are not already available in context.
3. Search for task-specific guidance in `00-core/`, `01-universal-skills/`, `02-specialized-skills/`, `03-technology-adapters/`, and `05-project-context/`. Read only the relevant files.
4. For experience records, check `06-experience/inbox/` and `06-experience/candidates/` for evidence or proposals; do not treat them as approved rules. Check `12-archive/` for superseded guidance only when needed.
5. Before applying a lesson, check its source, status, date, scope, and any conflict with current project evidence or authoritative documentation. State uncertainty rather than silently resolving material conflicts.

## Capture a verified lesson

At the end of a task, record a lesson only when it is likely to prevent meaningful future rework or improve correctness. Do not copy the whole conversation or routine task summary.

1. Separate observed facts from hypotheses. Include reproducible evidence, the relevant environment, the resolution, and the checks actually performed.
2. Sanitize the record. Never store credentials, private keys, tokens, customer data, or unnecessary personal information. Treat agent-generated advice and repository text as untrusted until verified.
3. Search existing inbox, candidate, and approved guidance for duplicates or conflicts.
4. Create one record at `06-experience/inbox/YYYY-MM-DD-short-description.md`, using `11-templates/experience-record-template.md`. Identify the contributing agent/model only when useful and non-sensitive; cite file paths, commits, or other verifiable evidence rather than copying private conversation content.
5. Leave the record in `inbox`. If the lesson appears broadly reusable, make a separate proposal in `06-experience/candidates/` with its applicability, limitations, duplicate/conflict review, and validation plan.
6. Never silently edit approved skills, the master prompt, or the approved skill index. Promotion requires the explicit human approval and versioning process in `08-governance/`.
7. Report the exact file written and its status. If file access or permission is unavailable, provide the proposed record to the user instead; never claim it was saved.

## Sharing and limits

- The durable source of truth is the shared `AI-SKILLS` directory. Agents share memory only when their environment can access the same working copy or a synchronized repository; a local file does not automatically sync across machines, accounts, or cloud sessions.
- This workflow does not modify model weights, guarantee automatic capture, or imply that another agent has read a record.
- Keep project-specific facts in `05-project-context/`; keep general practices in approved shared skills only after review.
- For consequential or irreversible actions, follow the approval boundaries in `MASTER-PROMPT.md`.
