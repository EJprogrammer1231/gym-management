---
name: project-evidence-documentation
description: Keep project documentation accurate, evidence-based, and synchronized with repository work. Use when starting a project, creating implementation plans, recording architecture decisions, completing features, changing requirements, or updating project status.
---

# Project Evidence Documentation

Use this skill to maintain durable project documentation inside `05-project-context/projects/<project-slug>/`.

## When to use

- Starting a new project or repository.
- Creating or reviewing a requirements register or implementation plan.
- Recording a design decision, architecture choice, migration, or approval.
- Completing a feature or milestone.
- Discovering a blocker, test result, deployment status, or changed requirement.
- Preparing a handoff for another agent.

## Required source of truth

Read `05-project-context/project-context-template.md`, `05-project-context/README.md`, and the active project README before editing.

Documentation must distinguish:

- **Confirmed:** supported by an existing approved requirement or observed repository evidence.
- **Assumption:** a safe working interpretation, not yet verified.
- **Open question:** unresolved and affecting implementation or scope.
- **Out of scope:** explicitly excluded.
- **Observed:** verified by code, command output, test, or deployed evidence.
- **Planned:** proposed but not implemented.
- **Approved:** explicitly approved by the authorized reviewer.

Never upgrade a planned or assumed item to implemented, tested, or deployed without evidence.

## Create a project context

Create this structure when a project first receives documentation:

```text
05-project-context/projects/<project-slug>/
  README.md
  requirements-register.md
  implementation-plan.md
  architecture-decisions/
  workflows/
  api/
  database/
  test-results/
  change-log.md
```

Do not create secret, credential, customer, or private-payment files in this directory.

Use the active project's README for:

- project status
- goals
- users and roles
- confirmed requirements
- assumptions
- open questions
- out-of-scope items
- technology and repository location
- security constraints
- change log
- source/evidence links

Use `11-templates/requirements-register-template.md` for requirements and `11-templates/architecture-decision-template.md` for major architecture decisions.

## Maintain documentation during implementation

After a meaningful repository change:

1. Inspect the diff and implementation.
2. Update the relevant project documentation.
3. Link changed files or modules using repository-relative paths.
4. Update requirement status and acceptance criteria only when evidence supports it.
5. Record actual commands and observed results in test documentation.
6. Record blockers and open decisions explicitly.
7. Add a dated change-log entry.
8. Add an architecture decision record only for a decision with meaningful trade-offs or future revisit triggers.

For each completed feature record:

- feature name
- implementation status
- scope
- relevant files/modules
- API or data changes
- security implications
- test commands and observed outcomes
- known limitations
- follow-up work

## Prohibited documentation behavior

- Do not copy private chat transcripts.
- Do not store secrets, raw card details, tokens, passwords, or unnecessary personal data.
- Do not claim tests passed when they were skipped or failed.
- Do not claim deployment or approval without observed evidence.
- Do not turn one-off fixes into approved global rules.
- Do not silently overwrite previous requirements or decisions.
- Do not place project-specific facts in global approved skills.

## End-of-task report

Include:

- project context files created or updated
- requirement or decision status changes
- evidence inspected
- tests run and observed results
- unresolved questions
- approvals still required
- next documentation update

## Canonical project guide

For the current Gym Management Platform, use:

- [Project context](/C:/GMS/AI-SKILLS/05-project-context/projects/gym-management-platform/README.md)
- [New project workflow](/C:/GMS/AI-SKILLS/10-workflows/new-project-workflow.md)
- [System design skill](/C:/GMS/AI-SKILLS/02-specialized-skills/system-design-and-architecture.md)
- [Requirements template](/C:/GMS/AI-SKILLS/11-templates/requirements-register-template.md)
