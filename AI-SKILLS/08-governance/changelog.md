# Changelog

## 1.7.0 — 2026-11-28
- Added a persistent multi-project registry with per-project Copilot-event, MOPA-workspace, and observe-only modes, all recording a confirm-each approval policy.
- Added validated local project-event ingestion and per-project event history; message text stays in project-local event records while the brain log contains metadata only.
- Added a project manager, shared Brain/Office project selector, project-scoped activity panels, and project events in the brain timeline.
- Restricted project API endpoints to loopback clients and handled malformed project IDs explicitly.
- Documented that automatic Copilot/filesystem connectors and MOPA file/command execution are not yet implemented; no project activity is fabricated.

## 1.6.0 — 2026-11-28
- Added a persistent, task-triggered MOPA office runtime that calls the configured local Ollama model and registers eight capability agents from the skill catalog.
- Added priority queueing, contextual collaboration records, task/message history, restart recovery, explicit resume, and live office state through the existing API and SSE stream.
- Replaced conceptual office personas with runtime-backed agent profiles and event-driven scene state; kept agents idle unless a real task or collaboration event is recorded.
- Documented that agents share one model, have no file/tool access, produce unverified output, and persist task/message text locally.
- Fixed invalid task requests returning HTTP 500, hardened priority validation, and recorded dependency-block events while restoring affected agents to idle.
- Increased small-text sizes across the brain atlas and virtual office, and prevented mobile text enlargement from creating horizontal overflow.

## 1.5.0 — 2026-11-28
- Added an explorable 3D virtual office route with selectable capability zones, skill-persona profiles, and a shared local event stream.
- Derived office personas from the existing Markdown skill catalog and displayed only recorded MOPA events as activity.
- Explicitly disclosed that agent, task, model-assignment, meeting, and communication feeds are not connected; no worker actions or conversations are fabricated.

## 1.4.0 — 2026-11-28
- Reworked the 3D view as a restrained, atlas-style cortical surface inspired by BrainBrowser and Connectome Workbench.
- Removed decorative random neural particles, synthetic network connections, neon scanning effects, and idle rotation.
- Mapped skill and region markers to the surface, limited relationship lines to documented links, and added relationship visibility and reset-view controls.
- Updated region colors, interaction guidance, and disclosure text to distinguish skill data, assistant events, and the procedural surface illustration.

## 1.3.0 — 2026-11-28
- Added an interactive React Three Fiber 3D brain dashboard with capability regions, skill inspection, event-driven activity, SSE updates, and development history.
- Connected skill nodes and local assistant events to the dashboard, while labeling generated anatomy and ambient neural activity as simulations.
- Added dashboard interaction and responsive-layout support; documented development, production, and CLI launch commands.

## 1.2.0 — 2026-11-28
- Added a runnable local RAG assistant using Node.js, Ollama embeddings, and a pretrained local chat model.
- Added semantic Markdown retrieval, a regenerable embedding cache, and user-confirmed experience drafts.
- Documented local setup and clarified that retrieval-based memory does not train model weights.

## 1.1.0 — 2026-11-28
- Added portable `mopa-brain` and `mopa-skill-builder` Agent Skills under `.agents/skills/`.
- Documented the file-backed experience pipeline and clarified cross-agent sharing, discovery, and model-training limitations.

## 1.0.0-baseline — 2026-10-22
- Initial generated baseline for reusable AI software-engineering skills.
- Added master prompt, core operating contract, retrieval and learning lifecycle, specialized engineering guidance, technology/agent adapters, project-context placeholders, governance, workflows, and templates.
- This baseline has not been automatically installed into or tested with any external agent.
