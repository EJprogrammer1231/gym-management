import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const MAX_SUMMARY_LENGTH = 500;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_PATH_LENGTH = 300;
const MAX_COMMAND_LENGTH = 120;
const PROJECT_EVENT_TYPES = new Set([
  "project_task_started",
  "project_task_updated",
  "project_task_completed",
  "project_task_failed",
  "project_file_read",
  "project_file_change_proposed",
  "project_file_changed",
  "project_file_added",
  "project_file_deleted",
  "project_command_started",
  "project_command_completed",
  "project_test_completed",
  "project_agent_message",
  "project_collaboration_started",
  "project_collaboration_completed"
]);
const SOURCE_BY_MODE = {
  "mopa-workspace": "mopa-agent",
  "copilot-events": "copilot-agent",
  "observe-only": "filesystem-monitor"
};
const VALID_STATUSES = new Set([
  "queued",
  "working",
  "awaiting_approval",
  "blocked",
  "completed",
  "failed",
  "idle"
]);

function projectError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function optionalText(value, field, maxLength) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > maxLength || value.includes("\0")) {
    throw projectError(`${field} must be a string of at most ${maxLength} characters.`);
  }
  return value.trim() || null;
}

function normalizeFilePath(value) {
  const filePath = optionalText(value, "filePath", MAX_PATH_LENGTH);
  if (!filePath) return null;
  const portablePath = filePath.replace(/\\/g, "/");
  if (
    portablePath.startsWith("/")
    || /^[a-zA-Z]:/.test(portablePath)
    || portablePath.split("/").some((part) => part === "..")
  ) {
    throw projectError("Project event file paths must be relative to the registered project.");
  }
  return portablePath;
}

function normalizeEvent(input, project, brain) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw projectError("Project event body must be a JSON object.");
  }
  if (!PROJECT_EVENT_TYPES.has(input.type)) {
    throw projectError("Project event type is not supported.");
  }
  if (input.source !== SOURCE_BY_MODE[project.mode]) {
    throw projectError(`Project mode ${project.mode} accepts events only from ${SOURCE_BY_MODE[project.mode]}.`, 403);
  }

  const status = optionalText(input.status, "status", 32);
  if (status && !VALID_STATUSES.has(status)) {
    throw projectError("Project event status is not supported.");
  }
  const skillIds = input.skillIds ?? [];
  if (
    !Array.isArray(skillIds)
    || skillIds.length > 20
    || skillIds.some((id) => typeof id !== "string" || !brain.skills.some((skill) => skill.id === id))
  ) {
    throw projectError("Project event skillIds must reference registered AI-SKILLS entries.");
  }
  const regionIds = input.regionIds ?? [];
  if (
    !Array.isArray(regionIds)
    || regionIds.length > 8
    || regionIds.some((id) => typeof id !== "string" || !brain.regions.some((region) => region.id === id))
  ) {
    throw projectError("Project event regionIds must reference registered MOPA capability regions.");
  }
  const message = input.type === "project_agent_message"
    ? optionalText(input.message, "message", MAX_MESSAGE_LENGTH)
    : null;
  if (input.type === "project_agent_message" && !message) {
    throw projectError("Project agent message events must include the recorded message.");
  }

  return {
    type: input.type,
    source: input.source,
    taskId: optionalText(input.taskId, "taskId", 100),
    actorId: optionalText(input.actorId, "actorId", 100),
    actorName: optionalText(input.actorName, "actorName", 100),
    status,
    filePath: normalizeFilePath(input.filePath),
    commandLabel: optionalText(input.commandLabel, "commandLabel", MAX_COMMAND_LENGTH),
    summary: optionalText(input.summary, "summary", MAX_SUMMARY_LENGTH),
    message,
    skillIds: [...new Set(skillIds)],
    regionIds: [...new Set(regionIds)]
  };
}

export function createProjectEventStore({
  dataDirectory,
  listProjects,
  getProject,
  recordEvent
}) {
  const eventDirectory = path.join(dataDirectory, "project-events");

  async function append(projectId, input, brain) {
    const project = await getProject(projectId);
    if (!project) throw projectError("Registered project was not found.", 404);
    const normalized = normalizeEvent(input, project, brain);
    const messageId = normalized.message ? randomUUID() : null;
    const timestamp = new Date().toISOString();
    const event = {
      id: randomUUID(),
      projectId: project.id,
      projectName: project.name,
      timestamp,
      ...normalized,
      messageId
    };

    await mkdir(eventDirectory, { recursive: true });
    await appendFile(path.join(eventDirectory, `${project.id}.jsonl`), `${JSON.stringify(event)}\n`, "utf8");
    const { message, ...eventMetadata } = event;
    const brainEvent = await recordEvent(dataDirectory, {
      type: event.type,
      source: event.source,
      skillIds: event.skillIds,
      regionIds: event.regionIds,
      details: {
        projectId: project.id,
        projectName: project.name,
        taskId: event.taskId,
        actorId: event.actorId,
        actorName: event.actorName,
        status: event.status,
        filePath: event.filePath,
        commandLabel: event.commandLabel,
        summary: event.summary,
        messageId
      }
    });
    return { event: eventMetadata, brainEvent };
  }

  async function listRecent(projectId, limit = 100) {
    const project = await getProject(projectId);
    if (!project) throw projectError("Registered project was not found.", 404);
    try {
      const lines = (await readFile(path.join(eventDirectory, `${project.id}.jsonl`), "utf8"))
        .split(/\r?\n/)
        .filter(Boolean);
      return lines.slice(-limit).reverse().map((line) => JSON.parse(line));
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }

  async function listRecentAll(limitPerProject = 25) {
    const projects = await listProjects();
    const events = await Promise.all(projects.map((project) => listRecent(project.id, limitPerProject)));
    return events.flat().sort((left, right) => right.timestamp.localeCompare(left.timestamp));
  }

  return { append, listRecent, listRecentAll };
}
