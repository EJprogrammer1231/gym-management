---
name: mopa-skill-builder
description: Convert a focused Markdown guide or repeatable workflow into a portable Agent Skill while keeping MOPA's canonical guidance, evidence, and approval rules intact.
---

# MOPA Skill Builder

Use this workflow when asked to turn existing Markdown guidance into a reusable, discoverable AI skill. A skill is an instruction package an agent can load for a task; it is not a new model or automatic memory service.

## Build a skill

1. Identify the `AI-SKILLS` package root and read the source Markdown, its references, and any relevant governance guidance before editing.
2. Select one bounded task or repeatable workflow. Do not create one skill per file by default, bundle unrelated topics, or copy the entire knowledge base into every skill.
3. Keep the existing approved Markdown as the canonical detailed reference unless the user explicitly requests a migration. Make the `SKILL.md` a concise, actionable entry point that links to relevant source files using paths that resolve from the skill directory.
4. Create the skill at `.agents/skills/<lowercase-hyphenated-name>/SKILL.md`. Its YAML frontmatter must include:
   - `name`: unique, lowercase, hyphen-separated, and matching the directory name.
   - `description`: the task it supports and clear signals for when an agent should load it.
5. Write task-specific instructions covering the goal, when to use the skill, required context, ordered procedure, expected output, verification, failure modes, and security/privacy limits where relevant. Prefer concrete checks and evidence over broad exhortations.
6. Preserve source attribution and limitations. Do not turn a hypothesis, one-off workaround, or candidate lesson into approved policy. Do not add scripts, pre-approved tools, or external dependencies unless explicitly needed and reviewed.
7. Check that the frontmatter parses, links resolve, instructions agree with approved MOPA guidance, and the skill can be tested using a harmless example. Report checks performed; do not claim a host discovered the skill without testing that host.
8. Update the relevant MOPA README or skill index so maintainers can find the new entry point. Keep the change scoped and preserve the original source.

## Review before promotion

New or materially changed skills must pass the applicable evidence, duplicate/conflict, security, and validation checks in `08-governance/skill-promotion-and-versioning.md`. Do not bypass an approval requirement by placing content in `.agents/skills/`; a file's location does not make its guidance approved.
