import { useEffect, useMemo, useState } from "react";
import { EVENT_LABELS, formatTime } from "./event-display.js";
import { useBrainData } from "./useBrainData.js";

const MODES = [
  {
    id: "mopa-workspace",
    label: "MOPA workspace",
    description: "For approval-gated MOPA file and command actions."
  },
  {
    id: "copilot-events",
    label: "Copilot events",
    description: "For real coding activity reported by a Copilot or VS Code integration."
  },
  {
    id: "observe-only",
    label: "Observe only",
    description: "For actual file and task events from a project monitor."
  }
];

function modeLabel(mode) {
  return MODES.find((item) => item.id === mode)?.label || mode;
}

function eventText(event) {
  if (event.summary) return event.summary;
  if (event.filePath) return event.filePath;
  if (event.commandLabel) return event.commandLabel;
  return EVENT_LABELS[event.type] || event.type.replaceAll("_", " ");
}

export default function ProjectManager() {
  const { brain, error, streamStatus, refreshBrain } = useBrainData();
  const [name, setName] = useState("");
  const [rootPath, setRootPath] = useState("");
  const [mode, setMode] = useState("copilot-events");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const projects = brain?.projects || [];
  const recentEvents = useMemo(() => (brain?.projectEvents || []).slice(0, 40), [brain]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "MOPA — Projects";
    return () => { document.title = previousTitle; };
  }, []);

  async function registerProject(event) {
    event.preventDefault();
    setSubmitting(true);
    setFormError("");
    setNotice("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, rootPath, mode })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Project API returned ${response.status}`);
      setName("");
      setRootPath("");
      setNotice(`Registered ${data.project.name}. Project activity will appear when its coding integration reports real events.`);
      await refreshBrain();
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!brain && error) {
    return (
      <main className="boot-error">
        <div className="boot-error-mark">M</div>
        <p className="eyebrow">MOPA PROJECTS</p>
        <h1>Could not load projects</h1>
        <p>{error}</p>
        <button className="primary-button" onClick={() => void refreshBrain()}>Try again</button>
      </main>
    );
  }

  if (!brain) {
    return <main className="boot-loading"><span className="loader-ring" />Loading MOPA projects…</main>;
  }

  return (
    <div className="projects-shell">
      <header className="topbar">
        <a className="brand-lockup" href="/" aria-label="MOPA home">
          <span className="brand-mark">M</span>
          <span className="brand-copy"><strong>MOPA</strong><small>LOCAL AI SYSTEM</small></span>
        </a>
        <div className="topbar-spacer" />
        <a className="office-nav-link" href="/">Brain</a>
        <a className="office-nav-link" href="/office">Office</a>
        <div className={`connection-pill connection-${streamStatus}`}>
          <span className="connection-dot" />
          <span>{streamStatus === "live" ? "LIVE SYNC" : streamStatus.toUpperCase()}</span>
        </div>
      </header>

      <main className="projects-main">
        <header className="projects-intro">
          <div>
            <p className="eyebrow">AI-SKILLS PROJECT CONNECTOR</p>
            <h1>Projects</h1>
            <p>Register different workspaces and select the real source of each project's activity.</p>
          </div>
          <nav aria-label="MOPA views">
            <a href="/">Brain</a>
            <a href="/office">Office</a>
          </nav>
        </header>

        <aside className="projects-disclosure" role="note">
          <strong>Current boundary:</strong> project events are stored locally and must come from the selected source. MOPA's current Ollama worker still cannot edit project files or run commands; the workspace mode records your confirm-each approval policy but does not enable those tools yet. Never send file contents or secrets in activity events.
        </aside>

        <div className="projects-columns">
          <section className="project-registration">
            <div className="project-section-heading">
              <p className="eyebrow">MULTI-PROJECT REGISTRY</p>
              <h2>Register a workspace</h2>
            </div>
            <form onSubmit={registerProject}>
              <label>
                <span>Project name</span>
                <input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Capstone web app" />
              </label>
              <label>
                <span>Absolute project folder</span>
                <input required maxLength={1024} value={rootPath} onChange={(event) => setRootPath(event.target.value)} placeholder="C:\Projects\capstone" />
              </label>
              <label>
                <span>Activity source</span>
                <select value={mode} onChange={(event) => setMode(event.target.value)}>
                  {MODES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
              <p className="project-mode-description">{MODES.find((item) => item.id === mode)?.description}</p>
              <p className="project-approval-note">Permission policy: ask you before every file change and command.</p>
              <button type="submit" className="project-submit" disabled={submitting}>
                {submitting ? "Registering…" : "Register project"}
              </button>
              {formError && <p className="project-feedback is-error" role="alert">{formError}</p>}
              {notice && <p className="project-feedback" role="status">{notice}</p>}
            </form>
          </section>

          <section className="project-list-section">
            <div className="project-section-heading">
              <p className="eyebrow">REGISTERED WORKSPACES</p>
              <h2>{projects.length} {projects.length === 1 ? "project" : "projects"}</h2>
            </div>
            {projects.length ? (
              <ul className="project-list">
                {projects.map((project) => (
                  <li key={project.id}>
                    <div className="project-card-heading">
                      <strong>{project.name}</strong>
                      <span>{modeLabel(project.mode)}</span>
                    </div>
                    <code>{project.rootPath}</code>
                    <small>Confirm-each approval · registered {formatTime(project.registeredAt)}</small>
                  </li>
                ))}
              </ul>
            ) : <p className="project-empty">No project workspaces registered. Brain and Office will continue to show global MOPA activity.</p>}
          </section>
        </div>

        <section className="project-activity-section">
          <div className="project-section-heading">
            <p className="eyebrow">RECORDED PROJECT ACTIVITY</p>
            <h2>Live work history</h2>
          </div>
          {recentEvents.length ? (
            <ul className="project-event-list">
              {recentEvents.map((event) => (
                <li key={event.id}>
                  <div className="project-event-meta">
                    <strong>{event.actorName || event.projectName}</strong>
                    <span>{EVENT_LABELS[event.type] || event.type.replaceAll("_", " ")}</span>
                    <time dateTime={event.timestamp}>{formatTime(event.timestamp)}</time>
                  </div>
                  <p>{eventText(event)}</p>
                  {event.message && <blockquote>{event.message}</blockquote>}
                  <small>{event.projectName}{event.filePath ? ` · ${event.filePath}` : ""}</small>
                </li>
              ))}
            </ul>
          ) : <p className="project-empty">No project events recorded yet. Activity appears only after the configured integration reports real work.</p>}
        </section>
      </main>
    </div>
  );
}
