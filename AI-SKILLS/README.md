# AI-SKILLS — Reusable Software Engineering Knowledge System

**Purpose:** a portable, reviewable baseline for AI coding agents working across multiple software projects.

## Quick start
1. Extract this package to `C:\AI-SKILLS` (or another stable local path).
2. Follow [`mopa-local/README.md`](./mopa-local/README.md) to start the atlas-style 3D skill dashboard or the local RAG assistant.
3. Open the `AI-SKILLS` directory itself as the workspace/repository if you want compatible agents to discover the project skills in `.agents/skills/`.
4. Read `MASTER-PROMPT.md` and test the skill integration with a harmless task. For other agent hosts, check `04-agent-adapters/` and the host's supported skill locations; discovery is not guaranteed by copying files alone.
5. Create project context under `05-project-context/projects/<project-slug>/`.
6. For each task, retrieve only relevant skills and project context.
7. Keep new experience in `06-experience/inbox/` and proposed reusable lessons in `06-experience/candidates/`; promotion requires the documented review and approval process.

## Operating principles
- Evidence before claims; never report a change, test, deployment, or approval that did not happen.
- Minimal relevant context: retrieve skills on demand rather than loading the whole repository.
- Safe change management: inspect before editing, define scope, plan, implement, verify, report.
- Controlled learning: capture sanitized experience in the inbox, validate generalized candidates, and require approval before promotion.
- No secrets in skills, logs, examples, or project context.
- Human approval is required for consequential production, destructive, financial, privacy-sensitive, or external actions.

## Important limitation
This package includes Agent Skills in `.agents/skills/` and a local RAG assistant with an atlas-style 3D skill dashboard in `mopa-local/`. The dashboard maps Markdown skill files and recorded local assistant events onto a procedural cortical surface illustration; it is not biological imaging or learned model weights. The package does not train foundation-model weights or automatically collect other agents' private chat histories. The assistant retrieves from Markdown and writes only user-confirmed, unreviewed learning drafts. Multiple agents share durable knowledge only when they can access the same working copy or synchronized repository. Agent integration and discovery still depend on the host, permissions, configuration, and workflow; test them instead of assuming they work.

## Structure
- `MASTER-PROMPT.md` — entry point and operating contract
- `.agents/skills/` — portable, task-triggered Agent Skill entry points
- `mopa-local/` — local Ollama RAG assistant and React Three Fiber skill-atlas dashboard
- `00-core/` — routing, lifecycle, and operating rules
- `01-universal-skills/` — reusable knowledge practices
- `02-specialized-skills/` — engineering disciplines
- `03-technology-adapters/` — technology-specific guidance
- `04-agent-adapters/` — integration contracts and agent notes
- `05-project-context/` — project-specific facts kept separate from global skills
- `06-experience/` — evidence, inbox, and candidate-learning pipeline
- `07-evaluation/` — quality and regression checks
- `08-governance/` — approvals, versioning, conflicts, and changelog
- `09-shared-knowledge/` — approved reusable skills index
- `10-workflows/` — repeatable task workflows
- `11-templates/` — standard records and checklists
- `12-archive/` — retired knowledge retained for audit/rollback
