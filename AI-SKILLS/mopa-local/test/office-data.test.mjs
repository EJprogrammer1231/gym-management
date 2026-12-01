import test from "node:test";
import assert from "node:assert/strict";
import { createOfficeAgents } from "../src/office-data.mjs";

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

test("registers distinct capability agents against real skill and model records", () => {
  const agents = createOfficeAgents(brain);
  assert.equal(agents.length, 2);
  assert.equal(agents[0].id, "mopa:frontend");
  assert.equal(agents[0].displayName, "MOPA Frontend Agent");
  assert.deepEqual(agents[0].skillIds, ["skills/react.md"]);
  assert.equal(agents[0].modelRef, "local-test-model");
  assert.equal(agents[0].status, "idle");
  assert.equal(agents[0].personality, null);
});

test("derives agent workload and bounded memory from persisted task and interaction records", () => {
  const state = {
    tasks: [
      {
        id: "task-running",
        title: "Current UI task",
        status: "running",
        assignedAgentId: "mopa:frontend"
      },
      {
        id: "task-done",
        title: "Completed API review",
        status: "completed",
        assignedAgentId: "mopa:backend",
        completedAt: "2026-01-01T00:00:00.000Z"
      }
    ],
    interactions: [{
      id: "interaction-1",
      taskId: "task-done",
      participantAgentIds: ["mopa:frontend", "mopa:backend"]
    }],
    agentStates: {
      "mopa:frontend": { status: "working", currentTaskId: "task-running" }
    }
  };

  const agents = createOfficeAgents(brain, state);
  const frontend = agents.find((agent) => agent.id === "mopa:frontend");
  const backend = agents.find((agent) => agent.id === "mopa:backend");
  assert.equal(frontend.currentTask.id, "task-running");
  assert.equal(frontend.availability, "busy");
  assert.deepEqual(frontend.collaboratorIds, ["mopa:backend"]);
  assert.equal(backend.memory[0].taskId, "task-done");
  assert.equal(backend.memory[0].source, "recorded-local-task");
});
