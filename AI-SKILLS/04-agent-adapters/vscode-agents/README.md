# VS Code Agent Adapter Notes

The package provides Agent Skills under `.agents/skills/`, including `mopa-brain` and `mopa-skill-builder`. GitHub Copilot documents `.agents/skills` as a supported project-skill location; support and discovery vary by host and version. See the [Agent Skills guide](https://docs.github.com/en/copilot/concepts/customizations/agent-skills).

Open the `AI-SKILLS` directory as the workspace/repository so its `.agents/skills/` directory is in scope. Check the exact VS Code agent and version for its supported skill locations and instruction precedence. Test with a harmless task that should trigger a skill; ask which skill was loaded and verify the behavior. Do not infer discovery from file presence, and do not assume one agent can see another agent's local files or conversation history.

The skills use the standard `SKILL.md` name and required `name`/`description` frontmatter. They do not pre-approve tools or grant filesystem permissions.
