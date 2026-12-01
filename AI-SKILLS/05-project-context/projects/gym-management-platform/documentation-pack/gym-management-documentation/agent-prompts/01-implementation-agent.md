# Prompt — Implementation Agent (Use only after explicit implementation approval)

Before coding:
1. Read `AGENT_BRIEF.md` and all relevant docs.
2. Read the approved planning decision record.
3. Confirm which phase is authorized.
4. Inspect the existing repository before modifying anything.
5. Do not overwrite existing work or secrets.

Implement only the approved phase. Use the architecture and business rules in the docs. Keep controllers thin, business rules in services, validate on the server, and enforce RBAC on every protected endpoint. Build real end-to-end functionality; no decorative controls, hardcoded production metrics, fake payment success, or frontend-only authorization.

For each task:
- State the files to create/change.
- Explain the implementation approach briefly.
- Implement in small reviewable steps.
- Add tests for business rules and permissions.
- Run lint, tests, and builds.
- Report exact results, failures, and remaining risks.
- Update documentation when behavior or decisions change.

Never use live payment credentials or production data during development. Never deploy or perform irreversible operations without explicit approval.
