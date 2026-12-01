# Gym Management Platform — Documentation Pack

This repository documentation pack is the approved planning baseline for a real-world, single-branch Gym Management Platform.

**Important:** This is a planning package. Do not begin implementation until the project owner explicitly approves the repository setup and implementation start.

## Start here
1. Read [`AGENT_BRIEF.md`](AGENT_BRIEF.md) before doing any work.
2. Read [`docs/01-project-overview.md`](docs/01-project-overview.md).
3. Read [`docs/02-requirements-and-scope.md`](docs/02-requirements-and-scope.md).
4. Review the architecture, database, workflows, security, testing, and roadmap documents.
5. Ask only essential unresolved questions. Clearly label assumptions.
6. Do not create or modify project code, repositories, accounts, or hosted services during planning.

## Documentation map
- `AGENT_BRIEF.md` — primary instructions for AI agents in VS Code.
- `docs/01-project-overview.md` — vision, business model, confirmed defaults.
- `docs/02-requirements-and-scope.md` — roles, MVP, later phases, exclusions.
- `docs/03-system-architecture.md` — application architecture and repository layout.
- `docs/04-database-design.md` — MongoDB collections, relationships, indexes, immutability.
- `docs/05-api-and-permissions.md` — REST API modules and RBAC matrix.
- `docs/06-business-workflows.md` — membership, payment, QR attendance, notification workflows.
- `docs/07-security-and-privacy.md` — security controls and threat model.
- `docs/08-ui-ux-specification.md` — page map and UI standards.
- `docs/09-testing-and-acceptance.md` — test strategy and acceptance criteria.
- `docs/10-hosting-and-integrations.md` — deployment, payment provider evaluation, cost notes.
- `docs/11-implementation-roadmap.md` — 8–12 week delivery plan and approval gates.
- `docs/12-open-decisions.md` — unresolved decisions and assumptions.
- `assets/` — architecture and workflow diagrams.
- `agent-prompts/` — copy-ready prompts for planning and implementation phases.

## Project defaults
- React + Vite + Tailwind CSS + Recharts
- Node.js + Express.js
- MongoDB Atlas
- Secure HTTP-only cookie sessions preferred for browser authentication
- PHP currency and Asia/Manila timezone
- Single branch initially; multi-branch compatible data model
- Modular monolith; no microservices for MVP
- Initial scale assumption: 500 members and 10 staff
- Vercel frontend, Render backend, MongoDB Atlas database
- Cash and online payments; sandbox during development
- In-app and email notifications
- QR-based attendance

## Planning-only status
No repository has been created, no payment provider has been configured, and no deployment has been performed by creating this documentation pack.
