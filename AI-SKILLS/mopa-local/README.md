# MOPA Local AI

MOPA is a local RAG assistant for the `AI-SKILLS` Markdown knowledge base, paired with an interactive 3D skill atlas and virtual office. Ollama runs the pretrained embedding and chat models on your computer. The atlas maps documented skills, their explicit relationships, and recorded assistant activity onto a procedural cortical surface illustration.

## Requirements

- Node.js 20 or newer
- npm
- [Ollama](https://ollama.com/download) installed and running locally when using the assistant

## Start the dashboard

From this directory, install dependencies once and start the development servers:

```powershell
npm install
npm run dev
```

Open `http://127.0.0.1:5173` for the brain atlas, `http://127.0.0.1:5173/office` for the virtual office, or `http://127.0.0.1:5173/projects` to register project workspaces. The Vite UI proxies its local API to `http://127.0.0.1:4174`. Views read skills from the parent `AI-SKILLS` directory, share local event and snapshot data under `.mopa/`, and receive updates over Server-Sent Events.

For a production build:

```powershell
npm run build
npm start
```

Then open `http://127.0.0.1:4174`. Run `npm run build` again whenever you change the UI. The server binds to loopback by default; `MOPA_HOST` and `MOPA_PORT` can be set to change the bind address and port.

### Virtual office data boundary

The `/office` view reuses the Markdown skill catalog and local MOPA event stream. It registers eight MOPA capability agents with distinct runtime IDs and capability profiles. They all use the same configured Ollama chat model; these are orchestration roles, not separately trained models.

Agents act only when a user submits or explicitly resumes a task. The local queue supports low, normal, and high priority, runs one task at a time, and can record a model-requested collaboration when another capability is genuinely needed. It does not create background work, idle chatter, meetings, or random activity. The 3D scene reflects recorded task and collaboration state; it is not evidence that agents can edit files or take actions outside the runtime.

Task instructions, model results, errors, and recorded agent messages are persisted locally in `.mopa/office-state.json`. Brain event records contain task and participant metadata, not message text. Do not submit secrets. Ollama output is generated text and is not independently verified. The agents have no file or tool access, and cannot implement code changes; review their results before relying on them. After a server restart, queued work is paused and interrupted work is marked for explicit user action rather than silently rerun.

The local API exposes `POST /api/tasks` to enqueue a task, `POST /api/tasks/:id/resume` to resume a paused, interrupted, or blocked task, `GET /api/brain` for the current catalog and office state, and `GET /api/events` for Server-Sent Events. Task submission accepts `title`, `description`, `regionId`, optional `priority`, and optional `dependsOnTaskIds`. The browser form currently exposes title, description, agent, and priority.

### Multi-project activity

The `/projects` page registers multiple existing absolute project folders with a per-project activity mode. The registry is stored in `.mopa/projects.json`; project events are stored in `.mopa/project-events/<project-id>.jsonl`. The brain and office project selector filters their recorded project activity, and the brain timeline includes project events. Project IDs, task IDs, relative file paths, status, summaries, skill IDs, and capability-region IDs are recorded as event metadata. Actual message text is kept only in the project event file, not copied into the brain event log. Do not submit secrets or file contents.

The loopback-only API supports `GET` and `POST /api/projects` and `GET` and `POST /api/projects/:id/events`. A registration body contains `name`, an existing absolute `rootPath`, and one of `mopa-workspace`, `copilot-events`, or `observe-only`. Event ingestion requires `type` and a matching `source`: `mopa-agent`, `copilot-agent`, or `filesystem-monitor` respectively. Event file paths must be relative to the registered workspace. The server validates event types, project mode/source, paths, skill IDs, and region IDs.

These are event contracts, not installed integrations: MOPA does not currently watch files, receive Copilot/VS Code events automatically, or let its Ollama workers edit files or run commands. Workspace registrations persist a `confirm-each` approval policy, but the approval UI and file/command executor are not implemented. Until a connector is added, project feeds remain empty unless a trusted local integration explicitly posts real events. The office task queue remains MOPA-wide and is not yet linked to project assignments.

### What the dashboard data means

- Skill nodes and their source paths come from Markdown files in the knowledge base.
- Relationship lines come from documented skill links and can be toggled. Region activity and animated event signals come from recorded local assistant events.
- The timeline navigates the recorded snapshots and events available since local tracking began.
- The cortical surface and its folds are generated visual illustrations, not MRI data or a biological atlas. Skill placement is a capability map, not neuroanatomical labeling or learned model weights.
- The model name shown in the UI is configuration; Ollama availability is checked when a task runs.

The viewer layout borrows established scientific visualization patterns: BrainBrowser's [surface viewer](https://brainbrowser.cbrain.mcgill.ca/) maps data onto an interactive 3D surface, while [Connectome Workbench](https://www.humanconnectome.org/software/connectome-workbench) pairs brain-surface exploration with atlas data. MOPA applies those patterns to its own Markdown skill catalog, not to neuroimaging data.

## Run the local assistant

Pull the default models and run the CLI:

```powershell
ollama pull qwen3:4b
ollama pull nomic-embed-text
npm run assistant
```

The first run indexes Markdown files in the parent `AI-SKILLS` folder and saves a regenerable embedding cache in `.mopa/index.json`. It may take a few minutes. Later runs reuse embeddings for unchanged files and refresh changed files.

Type a question to retrieve relevant guidance. Commands:

- `/reindex` - refresh the Markdown index
- `/learn` - ask the local model to draft a sanitized experience record from this session; inspect and confirm before saving it to `../06-experience/inbox/`
- `/help` - show commands
- `/exit` - quit

Experience records are unreviewed inbox material, not approved policy. Review and promote reusable lessons through the governance process in `../08-governance/`.

## Configuration and checks

Set environment variables in PowerShell before starting the assistant if you need different model names or an Ollama endpoint:

```powershell
$env:MOPA_CHAT_MODEL = "qwen3:4b"
$env:MOPA_EMBED_MODEL = "nomic-embed-text"
$env:OLLAMA_HOST = "http://127.0.0.1:11434"
npm run assistant
```

Only point `OLLAMA_HOST` at a server you trust. By default, requests go to local Ollama.

Run the focused automated tests and production build with:

```powershell
npm test
npm run build
```

## Limitations

- This is a RAG application around pretrained models, not a newly trained foundation model.
- The assistant only sees retrieved text and the current terminal conversation. It cannot access other agents' private chat histories.
- `/learn` creates a draft only after explicit confirmation; saved records still require review before promotion.
- The embedding cache is disposable and can be rebuilt. The Markdown files remain the source of truth.
