import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createProjectRegistry } from "../src/project-registry.mjs";

test("registers separate project roots with per-project mode and approval policy", async (t) => {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "mopa-project-registry-"));
  t.after(() => rm(dataDirectory, { recursive: true, force: true }));
  const projectRoot = path.join(dataDirectory, "capstone");
  await mkdir(projectRoot);
  const registry = createProjectRegistry(path.join(dataDirectory, ".mopa"));

  const project = await registry.registerProject({
    name: "Capstone",
    rootPath: projectRoot,
    mode: "mopa-workspace"
  });

  assert.equal(project.name, "Capstone");
  assert.equal(project.rootPath, projectRoot);
  assert.equal(project.mode, "mopa-workspace");
  assert.equal(project.approvalPolicy, "confirm-each");
  assert.equal((await registry.getProject(project.id)).id, project.id);
  assert.equal((await registry.listProjects()).length, 1);
});

test("rejects duplicate roots, missing folders, and unsupported execution modes", async (t) => {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "mopa-project-registry-"));
  t.after(() => rm(dataDirectory, { recursive: true, force: true }));
  const projectRoot = path.join(dataDirectory, "capstone");
  await mkdir(projectRoot);
  const registry = createProjectRegistry(path.join(dataDirectory, ".mopa"));
  const project = { name: "Capstone", rootPath: projectRoot, mode: "observe-only" };

  await registry.registerProject(project);
  await assert.rejects(registry.registerProject(project), (error) => error.status === 409);
  await assert.rejects(
    registry.registerProject({ ...project, rootPath: path.join(dataDirectory, "missing") }),
    /does not exist/
  );
  await assert.rejects(
    registry.registerProject({ ...project, rootPath: path.join(dataDirectory, "another"), mode: "unrestricted" }),
    /supported project execution mode/
  );
});
