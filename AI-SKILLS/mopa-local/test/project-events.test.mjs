import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createProjectEventStore } from "../src/project-events.mjs";

const brain = {
  regions: [{ id: "frontend" }],
  skills: [{ id: "skills/react.md" }]
};
const project = {
  id: "project-one",
  name: "Capstone",
  mode: "copilot-events"
};

async function createStore(t) {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "mopa-project-events-"));
  t.after(() => rm(dataDirectory, { recursive: true, force: true }));
  const recorded = [];
  const store = createProjectEventStore({
    dataDirectory,
    listProjects: async () => [project],
    getProject: async (projectId) => projectId === project.id ? project : null,
    recordEvent: async (_directory, event) => {
      recorded.push(event);
      return event;
    }
  });
  return { dataDirectory, recorded, store };
}

test("records project activity, preserves messages locally, and omits message text from brain events", async (t) => {
  const { dataDirectory, recorded, store } = await createStore(t);
  const result = await store.append(project.id, {
    type: "project_agent_message",
    source: "copilot-agent",
    taskId: "task-1",
    actorId: "copilot-session",
    actorName: "Copilot",
    message: "The form and API now use the same project ID.",
    skillIds: ["skills/react.md"],
    regionIds: ["frontend"]
  }, brain);

  assert.equal(result.event.projectId, project.id);
  assert.equal(result.event.message, undefined);
  assert.equal(recorded[0].details.messageId, result.event.messageId);
  assert.equal(recorded[0].details.projectName, project.name);
  assert.equal(recorded[0].details.message, undefined);

  const events = await store.listRecent(project.id);
  assert.equal(events[0].message, "The form and API now use the same project ID.");
  const stored = await readFile(
    path.join(dataDirectory, "project-events", `${project.id}.jsonl`),
    "utf8"
  );
  assert.match(stored, /form and API/);
});

test("rejects events from a different source and paths outside the registered project", async (t) => {
  const { store } = await createStore(t);
  await assert.rejects(
    store.append(project.id, {
      type: "project_file_changed",
      source: "filesystem-monitor",
      filePath: "src/App.jsx"
    }, brain),
    (error) => error.status === 403
  );
  await assert.rejects(
    store.append(project.id, {
      type: "project_file_changed",
      source: "copilot-agent",
      filePath: "..\\outside.txt"
    }, brain),
    /must be relative/
  );
  await assert.rejects(
    store.append(project.id, {
      type: "project_agent_message",
      source: "copilot-agent"
    }, brain),
    /must include the recorded message/
  );
});
