import { Suspense, lazy, useMemo, useState } from "react";
import ActivityList from "./ActivityList.jsx";
import { EVENT_LABELS, formatTime, regionEventIds } from "./event-display.js";
import ProjectActivity from "./ProjectActivity.jsx";
import ProjectManager from "./ProjectManager.jsx";
import ProjectSelector, { useSelectedProject } from "./useSelectedProject.jsx";
import { useBrainData } from "./useBrainData.js";

const BrainScene = lazy(() => import("./BrainScene.jsx"));
const VirtualOffice = lazy(() => import("./VirtualOffice.jsx"));

export default function App() {
  const route = window.location.pathname.replace(/\/+$/, "");
  if (route === "/projects") {
    return <ProjectManager />;
  }
  if (route === "/office") {
    return (
      <Suspense fallback={<main className="boot-loading"><span className="loader-ring" />Loading virtual office...</main>}>
        <VirtualOffice />
      </Suspense>
    );
  }
  return <BrainDashboard />;
}

function BrainDashboard() {
  const { brain, error, streamStatus, refreshBrain } = useBrainData();
  const projects = brain?.projects || [];
  const { selectedProjectId, selectedProject, selectProject } = useSelectedProject(projects, Boolean(brain));
  const [selectedRegionId, setSelectedRegionId] = useState("problem-solving");
  const [selectedSkillId, setSelectedSkillId] = useState(null);
  const [timelineIndex, setTimelineIndex] = useState(null);
  const [showRelationships, setShowRelationships] = useState(true);
  const [viewResetKey, setViewResetKey] = useState(0);

  const timeline = useMemo(() => {
    if (!brain) return [];
    const baselineTime = new Date(brain.trackingStartedAt).getTime();
    const snapshots = brain.snapshots.map((snapshot) => ({
      ...snapshot,
      timelineType: "snapshot",
      label: snapshot.type === "baseline" ? "Baseline" : "Skill update"
    }));
    const events = brain.events
      .filter((event) => !selectedProjectId || event.details?.projectId === selectedProjectId)
      .filter((event) => new Date(event.timestamp).getTime() >= baselineTime)
      .map((event) => ({
        ...event,
        timelineType: "event",
        label: EVENT_LABELS[event.type] || event.type
      }));
    return [...snapshots, ...events].sort((left, right) =>
      new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime()
    );
  }, [brain, selectedProjectId]);

  const currentTimelineIndex = Math.max(0, timeline.length - 1);
  const viewTimelineIndex = timelineIndex === null
    ? currentTimelineIndex
    : Math.min(timelineIndex, currentTimelineIndex);
  const selectedMoment = timeline[viewTimelineIndex];
  const cursorTime = selectedMoment?.timestamp || brain?.generatedAt || new Date().toISOString();
  const isLive = timelineIndex === null || viewTimelineIndex === currentTimelineIndex;

  const selectedSnapshot = useMemo(() => {
    if (!brain || !selectedMoment) return null;
    const cursor = new Date(cursorTime).getTime();
    return brain.snapshots
      .filter((snapshot) => new Date(snapshot.timestamp).getTime() <= cursor)
      .at(-1) || brain.snapshots[0] || null;
  }, [brain, cursorTime, selectedMoment]);

  const visibleSkillIds = useMemo(() => new Set(
    selectedSnapshot?.skills?.map((skill) => skill.id) || brain?.skills.map((skill) => skill.id) || []
  ), [brain, selectedSnapshot]);
  const visibleSkills = useMemo(
    () => (brain?.skills || []).filter((skill) => visibleSkillIds.has(skill.id)),
    [brain, visibleSkillIds]
  );
  const selectedRegion = brain?.regions.find((region) => region.id === selectedRegionId) || brain?.regions[0];
  const regionSkills = visibleSkills.filter((skill) => skill.region === selectedRegion?.id);
  const selectedSkill = brain?.skills.find((skill) => skill.id === selectedSkillId);
  const selectedRelationships = brain?.relationships.filter((relationship) =>
    relationship.from === selectedSkillId || relationship.to === selectedSkillId
  ) || [];

  const eventsAtCursor = useMemo(() => (brain?.events || [])
    .filter((event) => !selectedProjectId || event.details?.projectId === selectedProjectId)
    .filter((event) => new Date(event.timestamp).getTime() <= new Date(cursorTime).getTime()),
  [brain, cursorTime, selectedProjectId]);
  const projectActivity = (brain?.projectEvents || [])
    .filter((event) => (!selectedProjectId || event.projectId === selectedProjectId)
      && new Date(event.timestamp).getTime() <= new Date(cursorTime).getTime());
  const activityWindow = isLive
    ? Date.now() - 45000
    : new Date(cursorTime).getTime() - 15 * 60 * 1000;
  const recentEvents = eventsAtCursor.filter((event) =>
    new Date(event.timestamp).getTime() >= activityWindow
  );
  const activeSkillIds = new Set(recentEvents
    .filter((event) => event.type === "skill_used")
    .flatMap((event) => event.skillIds || []));
  const activeRegionIds = new Set(recentEvents.flatMap(regionEventIds));

  const selectedSkillEvents = selectedSkillId
    ? eventsAtCursor.filter((event) => event.skillIds?.includes(selectedSkillId)).slice(-8).reverse()
    : [];
  const recentLocalActivity = (brain?.events || [])
    .filter((event) => !event.details?.projectId)
    .filter((event) => new Date(event.timestamp).getTime() <= new Date(cursorTime).getTime())
    .slice(-6)
    .reverse();

  function chooseRegion(regionId) {
    setSelectedRegionId(regionId);
    setSelectedSkillId(null);
  }

  function chooseSkill(skillId) {
    setSelectedSkillId(skillId);
    const skill = brain?.skills.find((item) => item.id === skillId);
    if (skill) setSelectedRegionId(skill.region);
  }

  if (!brain && error) {
    return (
      <main className="boot-error">
        <div className="boot-error-mark">M</div>
        <p className="eyebrow">MOPA LOCAL BRAIN</p>
        <h1>Hindi ma-load ang brain dashboard</h1>
        <p>{error}</p>
        <p>Patakbuhin ang <code>npm run dev</code> mula sa <code>mopa-local</code> directory.</p>
        <button className="primary-button" onClick={() => void refreshBrain()}>Subukan muli</button>
      </main>
    );
  }

  if (!brain) {
    return <main className="boot-loading"><span className="loader-ring" />Binubuksan ang MOPA brain...</main>;
  }

  return (
    <div className="app-shell">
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
          <strong>Intelligence map</strong>
        </div>
        <div className="topbar-spacer" />
        <a className="office-nav-link" href="/office">Virtual office</a>
        <a className="office-nav-link" href="/projects">Projects</a>
        <ProjectSelector projects={projects} selectedProject={selectedProject} selectedProjectId={selectedProjectId} onSelect={selectProject} />
        <div className="model-pill" title="Configured local model names; availability comes from Ollama">
          <span className="model-pulse" />
          <span><small>LOCAL MODEL</small><strong>{brain.models.chat}</strong></span>
        </div>
        <div className={`connection-pill connection-${streamStatus}`}>
          <span className="connection-dot" />
          <span>{streamStatus === "live" ? "LIVE SYNC" : streamStatus === "reconnecting" ? "RECONNECTING" : "CONNECTING"}</span>
        </div>
      </header>

      <div className="workspace">
        <aside className="left-rail">
          <div className="rail-section-heading">
            <span>CAPABILITY REGIONS</span>
            <span className="rail-count">{brain.regions.length}</span>
          </div>
          <nav className="region-nav" aria-label="AI capability regions">
            {brain.regions.map((region) => {
              const count = visibleSkills.filter((skill) => skill.region === region.id).length;
              const active = activeRegionIds.has(region.id);
              return (
                <button
                  type="button"
                  key={region.id}
                  className={`region-nav-item ${selectedRegionId === region.id ? "is-selected" : ""} ${active ? "is-active" : ""}`}
                  onClick={() => chooseRegion(region.id)}
                  aria-pressed={selectedRegionId === region.id}
                >
                  <span className="region-icon" style={{ "--region-color": region.color }}>{region.icon}</span>
                  <span className="region-nav-copy">{region.name}</span>
                  {active && <span className="region-live-dot" aria-label="Recent actual activity" />}
                  <span className="region-count">{count}</span>
                </button>
              );
            })}
          </nav>

          <div className="rail-spacer" />

          <section className="rail-info-card">
            <div className="rail-info-top"><span className="mini-signal" />OBSERVABILITY</div>
            <p>Brain regions map to documented MOPA capabilities. They are not learned neural layers.</p>
            <div className="rail-info-foot">
              <span>{brain.skills.length} FILED SKILLS</span>
              <span>{eventsAtCursor.length} EVENTS</span>
            </div>
          </section>
          <div className="rail-footer">MOPA <span>v1.4</span> <b>·</b> LOCAL INSTANCE</div>
        </aside>

        <main className="main-panel">
          <div className="overview-bar">
            <div>
              <p className="eyebrow">SKILL ATLAS</p>
              <h1>MOPA capability atlas</h1>
              <p className="overview-subtitle">Explore documented skills, their relationships, and local assistant activity.</p>
            </div>
            <div className="overview-metrics">
              <div className="metric"><strong>{visibleSkills.length}</strong><span>SKILL NODES</span></div>
              <div className="metric-separator" />
              <div className="metric"><strong>{brain.relationships.length}</strong><span>SKILL CONNECTIONS</span></div>
              <div className="metric-separator" />
              <div className="metric"><strong>{eventsAtCursor.length}</strong><span>{selectedProject ? "PROJECT EVENTS" : "LOCAL EVENTS"}</span></div>
            </div>
          </div>

          <section className="brain-stage" aria-label="Interactive three-dimensional brain">
            <div className="stage-topline">
              <span className="stage-tag"><i /> CORTICAL SURFACE <small>SCHEMATIC</small></span>
              <span className="stage-interaction-hint">Drag to rotate <b>·</b> scroll to zoom <b>·</b> right-drag to pan</span>
              <div className="stage-controls">
                <button
                  type="button"
                  className={`stage-control ${showRelationships ? "is-on" : ""}`}
                  aria-pressed={showRelationships}
                  onClick={() => setShowRelationships((visible) => !visible)}
                >
                  Relationships <span>{showRelationships ? "On" : "Off"}</span>
                </button>
                <button type="button" className="stage-control" onClick={() => setViewResetKey((key) => key + 1)}>
                  Reset view
                </button>
              </div>
            </div>
            <div className="brain-canvas">
              <Suspense fallback={<div className="brain-loading"><span className="loader-ring" />Loading 3D cortex</div>}>
                <BrainScene
                  regions={brain.regions}
                  skills={visibleSkills}
                  relationships={brain.relationships}
                  selectedRegionId={selectedRegionId}
                  activeRegionIds={activeRegionIds}
                  activeSkillIds={activeSkillIds}
                  selectedSkillId={selectedSkillId}
                  showRelationships={showRelationships}
                  visibleSkills={visibleSkills}
                  viewResetKey={viewResetKey}
                  onSelectRegion={chooseRegion}
                  onSelectSkill={chooseSkill}
                />
              </Suspense>
              <div className="selected-region-overlay" style={{ "--region-color": selectedRegion?.color }}>{selectedRegion?.name}</div>
              <div className="stage-legend">
                <span><i className="legend-dot mapped" />Skill from Markdown</span>
                <span><i className="legend-dot actual" />Recent assistant activity</span>
              </div>
              {error && <div className="inline-warning">{error}</div>}
            </div>
            <div className="timeline-panel">
              <div className="timeline-heading">
                <div><span className="timeline-icon">↗</span><strong>Development timeline</strong></div>
                <span className="timeline-range">{timeline.length} recorded points <b>·</b> tracking since {formatTime(brain.trackingStartedAt)}</span>
              </div>
              <div className="timeline-controls">
                <span className="timeline-date">{selectedMoment ? formatTime(selectedMoment.timestamp) : "No history yet"}</span>
                <div className="timeline-track-wrap">
                  <input
                    className="timeline-slider"
                    aria-label="Explore previous brain development states"
                    type="range"
                    min="0"
                    max={Math.max(0, timeline.length - 1)}
                    step="1"
                    value={viewTimelineIndex}
                    onChange={(event) => setTimelineIndex(Number(event.target.value))}
                    style={{ "--slider-progress": `${timeline.length > 1 ? (viewTimelineIndex / (timeline.length - 1)) * 100 : 0}%` }}
                    disabled={timeline.length < 2}
                  />
                  <div className="timeline-ticks" aria-hidden="true">
                    {timeline.slice(0, 13).map((item, index) => (
                      <span key={item.id} className={index === viewTimelineIndex ? "tick-active" : ""} />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className={`live-button ${isLive ? "is-live" : ""}`}
                  onClick={() => setTimelineIndex(null)}
                  disabled={isLive}
                >
                  <span /> LIVE
                </button>
              </div>
              <div className="timeline-context">
                <span>{selectedMoment?.timelineType === "snapshot" ? `SNAPSHOT · ${selectedMoment.label}` : selectedMoment ? `EVENT · ${selectedMoment.label}` : "BASELINE"}</span>
                <span>{selectedSnapshot?.skills?.length || visibleSkills.length} skills in this state</span>
              </div>
            </div>
          </section>

          <div className="data-disclaimer">
            <span className="disclaimer-mark">i</span>
            <span><strong>How to read this:</strong> the cortical surface is a procedural illustration. Skill markers and documented links map to local Markdown; activity highlights come from recorded assistant events, not trained model weights.</span>
          </div>
        </main>

        <aside className="inspector">
          <div className="inspector-header">
            <div><p className="eyebrow">INSPECTOR</p><h2>{selectedSkill ? "Skill detail" : "Region detail"}</h2></div>
            <button type="button" className="refresh-button" onClick={() => void refreshBrain()} aria-label="Refresh brain data" title="Refresh data">↻</button>
          </div>

          {selectedSkill ? (
            <section className="detail-card selected-skill-card">
              <button type="button" className="back-to-region" onClick={() => setSelectedSkillId(null)}>← {selectedRegion?.name}</button>
              <div className="skill-status-row">
                <span className="skill-status-dot" style={{ "--region-color": selectedRegion?.color }} />
                <span>{selectedSkill.status === "approved" ? "APPROVED GUIDANCE" : "LOCAL SKILL FILE · HOST DISCOVERY UNVERIFIED"}</span>
              </div>
              <h3>{selectedSkill.title}</h3>
              <p className="skill-description">{selectedSkill.description}</p>
              <div className="file-location"><span>FILE SOURCE</span><code>{selectedSkill.path}</code></div>
              <div className="inspector-divider" />
              <div className="section-title"><span>RELATIONSHIPS</span><span>{selectedRelationships.length}</span></div>
              <div className="relationship-list">
                {selectedRelationships.length ? selectedRelationships.slice(0, 6).map((relationship) => {
                  const otherId = relationship.from === selectedSkill.id ? relationship.to : relationship.from;
                  const other = brain.skills.find((skill) => skill.id === otherId);
                  return (
                    <button type="button" key={`${relationship.from}-${relationship.to}-${relationship.type}`} onClick={() => other && chooseSkill(other.id)}>
                      <span className="relationship-line" style={{ "--region-color": brain.regions.find((item) => item.id === other?.region)?.color }} />
                      <span>{other?.title || otherId}</span>
                      <small>{relationship.type === "documented-reference" ? "CITES" : "SAME REGION"}</small>
                    </button>
                  );
                }) : <p className="empty-note">No explicit links recorded for this skill yet.</p>}
              </div>
              <div className="inspector-divider" />
              <div className="section-title"><span>ACTIVITY HISTORY</span><span>{selectedSkillEvents.length}</span></div>
              <ActivityList events={selectedSkillEvents} empty="No recorded activity for this skill in the selected history." />
            </section>
          ) : (
            <>
              <section className="region-summary" style={{ "--region-color": selectedRegion?.color }}>
                <div className="region-summary-orb">{selectedRegion?.icon}</div>
                <div>
                  <span className="region-caption">CAPABILITY REGION</span>
                  <h3>{selectedRegion?.name}</h3>
                  <p>{regionSkills.length} documented skill{regionSkills.length === 1 ? "" : "s"} mapped here</p>
                </div>
              </section>
              <section className="inspector-section">
                <div className="section-title"><span>SKILLS IN REGION</span><span>{regionSkills.length}</span></div>
                <div className="skill-list">
                  {regionSkills.length ? regionSkills.map((skill) => (
                    <button type="button" className="skill-row" key={skill.id} onClick={() => chooseSkill(skill.id)}>
                      <span className={`skill-state ${activeSkillIds.has(skill.id) ? "state-active" : ""}`} />
                      <span className="skill-row-copy"><strong>{skill.title}</strong><small>{skill.path}</small></span>
                      <span className="skill-chevron">›</span>
                    </button>
                  )) : <p className="empty-note">No documented skills are mapped to this region yet.</p>}
                </div>
              </section>
              <section className="inspector-section activity-section">
                <div className="section-title"><span>RECENT MOPA ACTIVITY</span><span className="actual-label">RECORDED</span></div>
                <ActivityList events={recentLocalActivity} empty="No assistant activity recorded yet. Run the local assistant to populate this feed." />
              </section>
              <section className="inspector-section activity-section">
                <div className="section-title"><span>{selectedProject ? `${selectedProject.name} ACTIVITY` : "ALL PROJECT ACTIVITY"}</span><span className="actual-label">RECORDED</span></div>
                <ProjectActivity events={projectActivity} empty="No project events recorded yet. Register a workspace and connect its real activity source." />
              </section>
            </>
          )}

          <div className="inspector-footnote">
            <span className={`sync-indicator ${streamStatus === "live" ? "sync-ok" : ""}`} />
            <span>EVENT STREAM {streamStatus.toUpperCase()}</span>
            <span className="footnote-spacer" />
            <span>{formatTime(brain.generatedAt)}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

