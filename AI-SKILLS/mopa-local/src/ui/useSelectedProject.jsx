import { useEffect, useState } from "react";

const STORAGE_KEY = "mopa.selected-project-id";
const CHANGE_EVENT = "mopa-project-selection-change";

function storedProjectId() {
  return localStorage.getItem(STORAGE_KEY) || "";
}

export function useSelectedProject(projects, projectsReady = true) {
  const [selectedProjectId, setSelectedProjectId] = useState(storedProjectId);

  useEffect(() => {
    if (projectsReady && selectedProjectId && !projects.some((project) => project.id === selectedProjectId)) {
      selectProject("");
    }
  }, [projects, projectsReady, selectedProjectId]);

  useEffect(() => {
    const handleSelectionChange = (event) => setSelectedProjectId(event.detail);
    window.addEventListener(CHANGE_EVENT, handleSelectionChange);
    return () => window.removeEventListener(CHANGE_EVENT, handleSelectionChange);
  }, []);

  function selectProject(projectId) {
    setSelectedProjectId(projectId);
    localStorage.setItem(STORAGE_KEY, projectId);
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: projectId }));
  }

  return {
    selectedProjectId,
    selectedProject: projects.find((project) => project.id === selectedProjectId) || null,
    selectProject
  };
}

export default function ProjectSelector({ projects, selectedProject, selectedProjectId, onSelect }) {
  function handleChange(event) {
    if (event.target.value === "__manage_projects__") {
      window.location.href = "/projects";
      return;
    }
    onSelect(event.target.value);
  }

  return (
    <div className="project-selector-row">
      <label className="project-selector">
        <span>TRACK PROJECT ACTIVITY</span>
        <select value={selectedProjectId} onChange={handleChange}>
          <option value="">All projects and local activity</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>{project.name}</option>
          ))}
          <option value="__manage_projects__">{projects.length ? "Manage projects…" : "Register a project…"}</option>
        </select>
      </label>
      {selectedProject && (
        <span className="project-selector-mode">{selectedProject.mode.replaceAll("-", " ")}</span>
      )}
    </div>
  );
}
