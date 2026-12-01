import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import ActivityList from "./ActivityList.jsx";
import { EVENT_LABELS, formatTime } from "./event-display.js";
import ProjectActivity from "./ProjectActivity.jsx";
import ProjectSelector, { useSelectedProject } from "./useSelectedProject.jsx";
import { useBrainData } from "./useBrainData.js";

const VirtualOfficeScene = lazy(() => import("./VirtualOfficeScene.jsx"));

const TASK_STATUS_LABELS = {
  queued: "Queued",
  running: "Working",
  completed: "Completed",
  blocked: "Blocked",
  failed: "Failed",
  paused: "Paused",
  interrupted: "Interrupted",
  cancelled: "Cancelled"
};

function agentName(agents, agentId) {
  return agents.find((agent) => agent.id === agentId)?.displayName || agentId;
}

export default function VirtualOffice() {
  const { brain, error, streamStatus, refreshBrain } = useBrainData();
  const projects = brain?.projects || [];
  const { selectedProjectId, selectedProject, selectProject } = useSelectedProject(projects, Boolean(brain));
  const [selectedAgentId, setSelectedAgentId] = useState(null);
  const [viewResetKey, setViewResetKey] = useState(0);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskPriority, setTaskPriority] = useState("normal");
  const [submitting, setSubmitting] = useState(false);
  const [resumingTaskId, setResumingTaskId] = useState(null);
  const [taskError, setTaskError] = useState("");
  const [taskNotice, setTaskNotice] = useState("");
  const office = brain?.office;
  const agents = office?.agents || [];
  const tasks = office?.tasks || [];
  const interactions = office?.interactions || [];
  const messages = office?.messages || [];
  const projectActivity = (brain?.projectEvents || [])
    .filter((event) => !selectedProjectId || event.projectId === selectedProjectId);
  const selectedAgent = agents.find((agent) => agent.id === selectedAgentId) || agents[0];
  const selectedRegion = selectedAgent?.region;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "MOPA — Virtual Office";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const selectedRelationships = useMemo(() => {
    if (!selectedAgent || !brain) return [];
    const selectedSkillIds = new Set(selectedAgent.skillIds);
    const skillById = new Map(brain.skills.map((skill) => [skill.id, skill]));
    return brain.relationships
      .filter((relationship) =>
        selectedSkillIds.has(relationship.from) || selectedSkillIds.has(relationship.to)
      )
      .map((relationship) => {
        const otherId = selectedSkillIds.has(relationship.from)
          ? relationship.to
          : relationship.from;
        return { relationship, skill: skillById.get(otherId) };
      })
      .filter((item) => item.skill);
  }, [brain, selectedAgent]);

  const agentEvents = useMemo(() => {
    if (!selectedAgent || !brain) return [];
    return brain.events
      .filter((event) =>
        event.kind === "actual"
        && (
          event.regionIds?.includes(selectedAgent.region.id)
          || event.skillIds?.some((skillId) => selectedAgent.skillIds.includes(skillId))
        )
      )
      .slice(-8)
      .reverse();
  }, [brain, selectedAgent]);

  const agentMessages = messages
    .filter((message) =>
      message.senderAgentId === selectedAgent?.id
      || message.recipientAgentId === selectedAgent?.id
    )
    .slice(0, 8);
  const actualEventsCount = brain?.events.filter((event) => event.kind === "actual").length || 0;

  async function submitTask(event) {
    event.preventDefault();
    setTaskError("");
    setTaskNotice("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: taskTitle,
          description: taskDescription,
          regionId: selectedRegion.id,
          priority: taskPriority
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Task API returned ${response.status}`);
      setTaskTitle("");
      setTaskDescription("");
      setSelectedAgentId(data.task.assignedAgentId);
      setTaskNotice("Task queued. Its status and model-generated response will appear below.");
      await refreshBrain();
    } catch (requestError) {
      setTaskError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function resumeTask(taskId) {
    setTaskError("");
    setTaskNotice("");
    setResumingTaskId(taskId);
    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(taskId)}/resume`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}"
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Task API returned ${response.status}`);
      setTaskNotice("Task resumed after explicit request.");
      await refreshBrain();
    } catch (requestError) {
      setTaskError(requestError.message);
    } finally {
      setResumingTaskId(null);
    }
  }

  if (!brain && error) {
    return (
      <main className="boot-error">
        <div className="boot-error-mark">M</div>
        <p className="eyebrow">MOPA VIRTUAL OFFICE</p>
        <h1>Hindi ma-load ang office data</h1>
        <p>{error}</p>
        <p>Patakbuhin ang <code>npm run dev</code> mula sa <code>mopa-local</code> directory.</p>
        <button className="primary-button" onClick={() => void refreshBrain()}>Subukan muli</button>
      </main>
    );
  }

  if (!brain || !office || !selectedAgent) {
    return <main className="boot-loading"><span className="loader-ring" />Binubuksan ang MOPA virtual office...</main>;
  }

  const stateEvents = tasks.reduce((count, task) => count + (task.status === "running" ? 1 : 0), 0);

  return (
    <div className="office-shell">
      <header className="topbar">
        <a className="brand-lockup" href="/" aria-label="MOPA home">
          <span className="brand-mark">M</span>
          <span className="brand-copy">
            <strong>MOPA</strong>
            <small>LOCAL AI SYSTEM</small>
          </span>
        </a>
        <div className="topbar-divider" />
        <div className="page-heading">
          <span className="breadcrumb">BRAIN SYSTEM</span>
          <span className="heading-separator">/</span>
          <strong>Virtual office</strong>
        </div>
        <div className="topbar-spacer" />
        <a className="office-nav-link" href="/">Brain monitor</a>
        <a className="office-nav-link" href="/projects">Projects</a>
        <ProjectSelector projects={projects} selectedProject={selectedProject} selectedProjectId={selectedProjectId} onSelect={selectProject} />
        <div className="model-pill" title="Shared configured Ollama model; availability is checked when a task runs">
          <span className="model-pulse" />
          <span><small>SHARED MODEL</small><strong>{office.model}</strong></span>
        </div>
        <div className={`connection-pill connection-${streamStatus}`}>
          <span className="connection-dot" />
          <span>{streamStatus === "live" ? "LIVE SYNC" : streamStatus === "reconnecting" ? "RECONNECTING" : "CONNECTING"}</span>
        </div>
      </header>

      <main className="office-main">
        <section className="office-intro">
          <div>
            <p className="eyebrow">MOPA LOCAL AGENT RUNTIME</p>
            <h1>Virtual office</h1>
            <p className="office-subtitle">Task-triggered capability agents, powered by real local Ollama calls.</p>
          </div>
          <div className="office-metrics">
            <div><strong>{agents.length}</strong><span>REGISTERED AGENTS</span></div>
            <div><strong>{tasks.length}</strong><span>RECORDED TASKS</span></div>
            <div><strong>{stateEvents}</strong><span>RUNNING NOW</span></div>
          </div>
        </section>

        <div className="office-data-notice" role="note">
          <span className="office-notice-icon">i</span>
          <p><strong>Runtime and privacy:</strong> each role is a MOPA agent that makes actual calls to the shared Ollama model. Agents only act on submitted tasks; work-related messages are generated and saved locally. They cannot edit files or use tools. Results are unverified model output. Task and message text is stored in <code>.mopa/office-state.json</code>; do not submit secrets.</p>
        </div>

        <form className="office-task-form" onSubmit={submitTask}>
          <div className="office-task-form-heading">
            <div>
              <p className="eyebrow">TASK-TRIGGERED WORK</p>
              <h2>Assign a task</h2>
            </div>
            <span>Queued by priority · one task runs at a time</span>
          </div>
          <div className="office-task-fields">
            <label>
              <span>Task title</span>
              <input
                required
                maxLength={120}
                value={taskTitle}
                onChange={(event) => setTaskTitle(event.target.value)}
                placeholder="What should this agent work on?"
              />
            </label>
            <label>
              <span>Assign to capability agent</span>
              <select value={selectedAgent.id} onChange={(event) => setSelectedAgentId(event.target.value)}>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>{agent.displayName}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Priority</span>
              <select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)}>
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="office-task-description">
              <span>Task instructions</span>
              <textarea
                required
                maxLength={4000}
                rows={3}
                value={taskDescription}
                onChange={(event) => setTaskDescription(event.target.value)}
                placeholder="Provide the context and desired outcome. The agent has no file or tool access."
              />
            </label>
            <button type="submit" className="office-submit-task" disabled={submitting}>
              {submitting ? "Queueing…" : "Assign task"}
            </button>
          </div>
          {taskError && <p className="office-task-feedback is-error" role="alert">{taskError}</p>}
          {taskNotice && <p className="office-task-feedback" role="status">{taskNotice}</p>}
        </form>

        <div className="office-layout">
          <aside className="office-departments">
            <div className="office-section-heading"><span>REGISTERED AGENTS</span><span>{agents.length}</span></div>
            <nav aria-label="Registered MOPA agents">
              {agents.map((agent) => (
                <button
                  type="button"
                  key={agent.id}
                  className={`office-department ${selectedAgent.id === agent.id ? "is-selected" : ""}`}
                  style={{ "--region-color": agent.region.color }}
                  onClick={() => setSelectedAgentId(agent.id)}
                  aria-pressed={selectedAgent.id === agent.id}
                >
                  <span className="office-zone-icon" style={{ "--region-color": agent.region.color }}>{agent.avatar}</span>
                  <span className="office-department-copy">
                    <strong>{agent.displayName}</strong>
                    <small>{agent.status} · {agent.skills.length} skills</small>
                  </span>
                  <span className={`office-status-dot office-status-${agent.status}`} title={`Runtime status: ${agent.status}`} />
                </button>
              ))}
            </nav>
            <p className="office-rail-note">Each agent has a distinct capability role and a persistent runtime ID. They share the configured chat model.</p>
          </aside>

          <section className="office-world-panel" aria-label="Interactive virtual office">
            <div className="office-world-toolbar">
              <span><i /> LIVE TASK VIEW <small>EVENT-DRIVEN</small></span>
              <span className="office-control-hint">Drag to orbit · scroll to zoom · right-drag to pan</span>
              <button type="button" className="stage-control" onClick={() => setViewResetKey((key) => key + 1)}>Reset view</button>
            </div>
            <div className="office-canvas">
              <Suspense fallback={<div className="brain-loading"><span className="loader-ring" />Loading 3D office</div>}>
                <VirtualOfficeScene
                  regions={brain.regions}
                  agents={agents}
                  tasks={tasks}
                  interactions={interactions}
                  selectedAgentId={selectedAgent.id}
                  viewResetKey={viewResetKey}
                  onSelectAgent={setSelectedAgentId}
                />
              </Suspense>
              <div className="office-selected-label" style={{ "--region-color": selectedRegion.color }}>
                <span>{selectedAgent.avatar}</span>{selectedAgent.displayName}
                <small>{selectedAgent.status.toUpperCase()}</small>
              </div>
              {error && <div className="inline-warning">{error}</div>}
            </div>
            <div className="office-world-footer">
              <span><i className="office-legend-dot" /> Agent state from local task runtime</span>
              <span>Meeting movement only while a recorded assistance interaction is active</span>
            </div>
          </section>

          <aside className="office-inspector">
            <div className="office-inspector-heading">
              <div><p className="eyebrow">REGISTERED AGENT</p><h2>{selectedAgent.displayName}</h2></div>
              <button type="button" className="refresh-button" onClick={() => void refreshBrain()} aria-label="Refresh office data" title="Refresh data">↻</button>
            </div>

            <section className="office-persona-card" style={{ "--region-color": selectedRegion.color }}>
              <div className="office-persona-icon">{selectedAgent.avatar}</div>
              <div>
                <span>{selectedAgent.id}</span>
                <h3>{selectedAgent.role}</h3>
                <p>{selectedAgent.runtimeIdentity} · {selectedAgent.status}</p>
              </div>
            </section>

            <section className="office-inspector-section">
              <div className="office-section-heading"><span>WORK PROFILE</span><span>{selectedAgent.availability.toUpperCase()}</span></div>
              <dl className="office-facts">
                <div><dt>Shared model</dt><dd>{selectedAgent.modelRef}</dd></div>
                <div><dt>Current assignment</dt><dd>{selectedAgent.currentTask?.title || "None"}</dd></div>
                <div><dt>Workload</dt><dd>{selectedAgent.workload} queued or active</dd></div>
                <div><dt>Schedule</dt><dd>On-demand; no background tasks</dd></div>
                <div><dt>Personality</dt><dd>{selectedAgent.personality ? "Configured" : "Not configured"}</dd></div>
              </dl>
              {selectedAgent.currentTask?.phase && (
                <p className="office-current-phase">Current phase: {selectedAgent.currentTask.phase}</p>
              )}
            </section>

            <section className="office-inspector-section">
              <div className="office-section-heading"><span>REGISTERED SKILLS</span><span>{selectedAgent.skills.length}</span></div>
              {selectedAgent.skills.length ? (
                <ul className="office-skill-list">
                  {selectedAgent.skills.map((skill) => (
                    <li key={skill.id}>
                      <strong>{skill.title}</strong>
                      <code>{skill.path}</code>
                    </li>
                  ))}
                </ul>
              ) : <p className="empty-note">No documented skills are mapped to this capability agent.</p>}
            </section>

            <section className="office-inspector-section">
              <div className="office-section-heading"><span>DOCUMENTED SKILL LINKS</span><span>{selectedRelationships.length}</span></div>
              <ul className="office-link-list">
                {selectedRelationships.slice(0, 5).map(({ relationship, skill }, index) => (
                  <li key={`${relationship.from}-${relationship.to}-${relationship.type}-${index}`}>
                    <span className="office-relationship-line" style={{ "--region-color": selectedRegion.color }} />
                    <span>{skill.title}</span>
                    <small>{relationship.type === "documented-reference" ? "REFERENCE" : "SAME ZONE"}</small>
                  </li>
                ))}
                {!selectedRelationships.length && <li className="office-empty-link">No linked skills recorded.</li>}
              </ul>
            </section>

            <section className="office-inspector-section">
              <div className="office-section-heading"><span>RECENT ASSIGNMENTS</span><span>{selectedAgent.memory.length}</span></div>
              {selectedAgent.memory.length ? (
                <ul className="office-history-list">
                  {selectedAgent.memory.map((record) => (
                    <li key={record.taskId}>
                      <strong>{record.title}</strong>
                      <small>{record.status} · {formatTime(record.completedAt)}</small>
                    </li>
                  ))}
                </ul>
              ) : <p className="empty-note">No completed task history has been recorded for this agent.</p>}
            </section>

            <section className="office-inspector-section office-message-section">
              <div className="office-section-heading"><span>RECORDED AGENT MESSAGES</span><span>{agentMessages.length}</span></div>
              {agentMessages.length ? (
                <div className="office-message-list">
                  {agentMessages.map((message) => (
                    <article className="office-message" key={message.id}>
                      <header>
                        <strong>{agentName(agents, message.senderAgentId)}</strong>
                        <small>{message.type.replaceAll("_", " ")}</small>
                      </header>
                      {message.recipientAgentId && (
                        <p className="office-message-recipient">To {agentName(agents, message.recipientAgentId)}</p>
                      )}
                      <p>{message.content}</p>
                      <time dateTime={message.timestamp}>{formatTime(message.timestamp)}</time>
                    </article>
                  ))}
                </div>
              ) : <p className="empty-note">Messages appear only when an actual task call or contextual collaboration creates one.</p>}
            </section>

            <section className="office-inspector-section office-activity-section">
              <div className="office-section-heading"><span>RECENT RUNTIME EVENTS</span><span className="actual-label">RECORDED</span></div>
              <ActivityList events={agentEvents} empty="No recorded event is associated with this agent yet." />
            </section>

            <section className="office-inspector-section office-activity-section">
              <div className="office-section-heading">
                <span>PROJECT ACTIVITY</span>
                <span>{selectedProject ? selectedProject.name : "ALL PROJECTS"}</span>
              </div>
              <ProjectActivity
                events={projectActivity}
                empty="No project events recorded yet. Register a workspace and connect its real activity source."
                limit={8}
              />
            </section>

            <section className="office-inspector-section">
              <div className="office-section-heading"><span>RECENT TASKS</span><span>{tasks.length}</span></div>
              <ul className="office-task-list">
                {tasks.slice(0, 6).map((task) => (
                  <li key={task.id}>
                    <div className="office-task-card-heading">
                      <strong>{task.title}</strong>
                      <span className={`office-task-status status-${task.status}`}>{TASK_STATUS_LABELS[task.status] || task.status}</span>
                    </div>
                    <small>{agentName(agents, task.assignedAgentId)} · {task.priority} priority</small>
                    {task.result && <p>{task.result.slice(0, 220)}{task.result.length > 220 ? "…" : ""}</p>}
                    {task.error && <p className="office-task-error">{task.error}</p>}
                    {["paused", "interrupted", "blocked"].includes(task.status) && (
                      <button
                        type="button"
                        className="office-resume-task"
                        onClick={() => void resumeTask(task.id)}
                        disabled={resumingTaskId === task.id}
                      >
                        {resumingTaskId === task.id ? "Resuming…" : "Resume task"}
                      </button>
                    )}
                  </li>
                ))}
                {!tasks.length && <li className="office-empty-task">No tasks submitted. Agents remain idle.</li>}
              </ul>
              {interactions.length > 0 && (
                <div className="office-interaction-history">
                  <div className="office-section-heading"><span>COLLABORATION HISTORY</span><span>{interactions.length}</span></div>
                  {interactions.slice(0, 4).map((interaction) => (
                    <p key={interaction.id}>
                      {interaction.reason} <small>{interaction.status} · {interaction.participantAgentIds.map((id) => agentName(agents, id)).join(" + ")}</small>
                    </p>
                  ))}
                </div>
              )}
            </section>

            <div className="office-inspector-foot">
              <span className={`sync-indicator ${streamStatus === "live" ? "sync-ok" : ""}`} />
              <span>EVENT STREAM {streamStatus.toUpperCase()}</span>
              <span className="footnote-spacer" />
              <span>{formatTime(brain.generatedAt)}</span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
