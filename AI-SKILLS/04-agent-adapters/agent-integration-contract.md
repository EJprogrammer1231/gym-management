# Agent Integration Contract

This directory defines expected behavior, not guaranteed automatic integration.

An agent adapter should specify:
- How the agent is instructed to read `MASTER-PROMPT.md`
- How skills are discovered and selected
- Which filesystem, terminal, network, and repository permissions exist
- Which actions require confirmation
- How tool failures and unavailable files are reported
- How evidence, tests, and diffs are surfaced
- How knowledge candidates are proposed without silent promotion
- How platform-specific instruction precedence is handled

Never assume that installing these Markdown files automatically changes an agent's behavior. Test the integration with a harmless sample task.
