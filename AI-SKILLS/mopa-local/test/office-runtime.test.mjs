import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createOfficeRuntime } from "../src/office-runtime.mjs";

const brain = {
  models: { chat: "local-test-model" },
  regions: [
    { id: "frontend", name: "Frontend Intelligence", color: "#78b8ad", icon: "FE" },
    { id: "backend", name: "Backend Intelligence", color: "#7fa6c3", icon: "BE" }
  ],
  skills: [
    { id: "skills/react.md", title: "React", description: "Build React interfaces.", path: "skills/react.md", region: "frontend" },
    { id: "skills/node.md", title: "Node", description: "Build Node services.", path: "skills/node.md", region: "backend" }
  ]
};

async function createRuntime(t, responses) {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "mopa-office-runtime-"));
  t.after(() => rm(dataDirectory, { recursive: true, force: true }));
  const events = [];
  const calls = [];
  const runtime = createOfficeRuntime({
    dataDirectory,
    loadBrain: async () => brain,
    chat: async (messages) => {
      calls.push(messages);
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return response;
    },
    recordEvent: async (_directory, event) => {
      events.push(event);
      return event;
    }
  });
  return { runtime, dataDirectory, events, calls };
}

test("runs a task through Ollama calls and records a real, task-triggered collaboration", async (t) => {
  const { runtime, dataDirectory, events, calls } = await createRuntime(t, [
    JSON.stringify({
      needsCollaboration: true,
      collaboratorRegionId: "backend",
      collaborationReason: "The task requires an API contract review.",
      draft: "Initial interface analysis."
    }),
    "The API should use a stable response envelope.",
    "Final answer includes the collaborator's API guidance."
  ]);

  const accepted = await runtime.submitTask(brain, {
    title: "Review API integration",
    description: "Review the UI and API boundary.",
    regionId: "frontend",
    priority: "high"
  });
  assert.equal(accepted.status, "queued");
  await runtime.waitForIdle();

  const office = await runtime.getState(brain);
  assert.equal(office.tasks[0].status, "completed");
  assert.match(office.tasks[0].result, /collaborator's API guidance/);
  assert.equal(office.interactions[0].status, "completed");
  assert.deepEqual(office.interactions[0].participantAgentIds, ["mopa:frontend", "mopa:backend"]);
  assert.deepEqual(office.messages.map((message) => message.type).sort(), [
    "assistance_request",
    "assistance_response",
    "task_result"
  ]);
  assert.equal(calls.length, 3);
  assert.ok(events.some((event) => event.type === "office_collaboration_requested"));
  assert.ok(events.some((event) => event.type === "office_collaboration_completed"));
  assert.ok(events.every((event) => !JSON.stringify(event.details).includes("Review the UI")));

  const storedState = JSON.parse(await readFile(path.join(dataDirectory, "office-state.json"), "utf8"));
  assert.equal(storedState.tasks[0].status, "completed");
  assert.equal(office.agents.find((agent) => agent.id === "mopa:frontend").status, "idle");
});

test("surfaces Ollama failures as failed tasks instead of simulated success", async (t) => {
  const { runtime, events } = await createRuntime(t, [new Error("Cannot reach local Ollama.")]);
  await runtime.submitTask(brain, {
    title: "Summarize API responsibilities",
    description: "List relevant responsibilities.",
    regionId: "backend"
  });
  await runtime.waitForIdle();

  const office = await runtime.getState(brain);
  assert.equal(office.tasks[0].status, "failed");
  assert.match(office.tasks[0].error, /Cannot reach local Ollama/);
  assert.equal(office.tasks[0].result, null);
  assert.ok(events.some((event) => event.type === "office_task_failed"));
});

test("rejects invalid assignments and priorities, and fails malformed agent output", async (t) => {
  const { runtime } = await createRuntime(t, ["not a JSON proposal"]);
  await assert.rejects(
    runtime.submitTask(brain, {
      title: "Invalid assignment",
      description: "This should not be queued.",
      regionId: "missing"
    }),
    (error) => error.status === 400 && /registered MOPA capability agent/.test(error.message)
  );
  await assert.rejects(
    runtime.submitTask(brain, {
      title: "Invalid priority",
      description: "Inherited object keys are not valid priorities.",
      regionId: "frontend",
      priority: "constructor"
    }),
    (error) => error.status === 400 && /priority must be low, normal, or high/.test(error.message)
  );
  await runtime.submitTask(brain, {
    title: "Validate structured output",
    description: "Return a valid task result.",
    regionId: "frontend"
  });
  await runtime.waitForIdle();

  const office = await runtime.getState(brain);
  assert.equal(office.tasks[0].status, "failed");
  assert.match(office.tasks[0].error, /required JSON task proposal/);
});

test("blocks tasks whose dependency failed and returns the assigned agent to idle", async (t) => {
  const { runtime, events } = await createRuntime(t, [new Error("Ollama is unavailable.")]);
  const failedTask = await runtime.submitTask(brain, {
    title: "Prepare prerequisite",
    description: "This task will fail before its dependent task is submitted.",
    regionId: "frontend"
  });
  await runtime.waitForIdle();

  const blockedTask = await runtime.submitTask(brain, {
    title: "Continue dependent work",
    description: "This task depends on a failed prerequisite.",
    regionId: "backend",
    dependsOnTaskIds: [failedTask.id]
  });
  await runtime.waitForIdle();

  const office = await runtime.getState(brain);
  assert.equal(office.tasks.find((task) => task.id === blockedTask.id).status, "blocked");
  assert.equal(office.agents.find((agent) => agent.id === "mopa:backend").status, "idle");
  assert.ok(events.some((event) => event.type === "office_task_blocked"));
});

test("pauses queued tasks on restart and requires explicit resume", async (t) => {
  const { runtime, dataDirectory, events } = await createRuntime(t, [
    JSON.stringify({
      needsCollaboration: false,
      collaboratorRegionId: null,
      collaborationReason: "",
      draft: "Resumed task result."
    })
  ]);
  const timestamp = new Date().toISOString();
  await writeFile(path.join(dataDirectory, "office-state.json"), JSON.stringify({
    version: 1,
    tasks: [
      {
        id: "task-queued",
        title: "Queued task",
        description: "Resume only after explicit user action.",
        regionId: "frontend",
        assignedAgentId: "mopa:frontend",
        priority: "normal",
        status: "queued",
        dependsOnTaskIds: [],
        createdAt: timestamp,
        updatedAt: timestamp
      },
      {
        id: "task-running",
        title: "Interrupted task",
        description: "Was active when the server stopped.",
        regionId: "backend",
        assignedAgentId: "mopa:backend",
        priority: "normal",
        status: "running",
        dependsOnTaskIds: [],
        createdAt: timestamp,
        updatedAt: timestamp
      }
    ],
    interactions: [],
    messages: [],
    agentStates: {
      "mopa:frontend": { status: "queued", currentTaskId: "task-queued" },
      "mopa:backend": { status: "working", currentTaskId: "task-running" }
    }
  }), "utf8");

  await runtime.recover(brain);
  let office = await runtime.getState(brain);
  assert.equal(office.tasks.find((task) => task.id === "task-queued").status, "paused");
  assert.equal(office.tasks.find((task) => task.id === "task-running").status, "interrupted");
  assert.match(office.tasks.find((task) => task.id === "task-queued").error, /Resume it/);

  await runtime.resumeTask(brain, "task-queued");
  await runtime.waitForIdle();
  office = await runtime.getState(brain);
  assert.equal(office.tasks.find((task) => task.id === "task-queued").status, "completed");
  assert.equal(office.tasks.find((task) => task.id === "task-running").status, "interrupted");
  assert.ok(events.some((event) => event.type === "office_task_interrupted"));
});
