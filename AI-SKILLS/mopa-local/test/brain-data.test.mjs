import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  buildSkillCatalog,
  buildSkillRelationships,
  ensureInventorySnapshot,
  recordBrainEvent
} from "../src/brain-data.mjs";

async function createKnowledgeRoot(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "mopa-brain-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "02-specialized-skills"), { recursive: true });
  await mkdir(path.join(root, ".agents", "skills", "mopa-memory"), { recursive: true });
  await mkdir(path.join(root, "09-shared-knowledge"), { recursive: true });
  await writeFile(
    path.join(root, "09-shared-knowledge", "skill-index.md"),
    "- `02-specialized-skills/security-engineering.md`\n- `02-specialized-skills/testing-and-verification.md`\n",
    "utf8"
  );
  await writeFile(
    path.join(root, "02-specialized-skills", "security-engineering.md"),
    "# Security Engineering\n\nSee `02-specialized-skills/testing-and-verification.md` for validation.\n",
    "utf8"
  );
  await writeFile(
    path.join(root, "02-specialized-skills", "testing-and-verification.md"),
    "# Testing and Verification\n\nVerify scoped changes.\n",
    "utf8"
  );
  await writeFile(
    path.join(root, ".agents", "skills", "mopa-memory", "SKILL.md"),
    "---\nname: mopa-memory\ndescription: Retrieve and capture MOPA memory.\n---\n\n# MOPA Memory\n",
    "utf8"
  );
  return root;
}

test("catalogs skills from files and marks host discovery as unverified", async (t) => {
  const root = await createKnowledgeRoot(t);
  const skills = await buildSkillCatalog(root);
  assert.equal(skills.length, 3);
  assert.equal(skills.find((skill) => skill.path.includes("security-engineering")).status, "approved");
  assert.equal(skills.find((skill) => skill.path.includes("SKILL.md")).status, "host-discovery-unverified");
  assert.equal(skills.find((skill) => skill.path.includes("security-engineering")).region, "security-optimization");

  const links = buildSkillRelationships(skills);
  assert.ok(links.some((link) => link.type === "documented-reference"));
});

test("records an initial baseline and actual skill-change snapshots", async (t) => {
  const root = await createKnowledgeRoot(t);
  const dataDirectory = path.join(root, ".mopa");
  const initialSkills = await buildSkillCatalog(root);
  const baseline = await ensureInventorySnapshot(dataDirectory, initialSkills);
  assert.equal(baseline.changes.length, 0);

  await writeFile(
    path.join(root, "02-specialized-skills", "testing-and-verification.md"),
    "# Testing and Verification\n\nUpdated verification guidance.\n",
    "utf8"
  );
  await writeFile(
    path.join(root, ".agents", "skills", "mopa-memory", "SKILL.md"),
    "---\nname: mopa-memory\ndescription: Retrieve, review, and capture MOPA memory.\n---\n\n# MOPA Memory\n",
    "utf8"
  );
  const updatedSkills = await buildSkillCatalog(root);
  const changes = await ensureInventorySnapshot(dataDirectory, updatedSkills);
  assert.deepEqual(changes.changes.map((change) => change.type).sort(), ["skill_updated", "skill_updated"]);

  const snapshots = (await readFile(path.join(dataDirectory, "brain-snapshots.jsonl"), "utf8"))
    .trim().split(/\r?\n/).map((line) => JSON.parse(line));
  const events = (await readFile(path.join(dataDirectory, "brain-events.jsonl"), "utf8"))
    .trim().split(/\r?\n/).map((line) => JSON.parse(line));
  assert.equal(snapshots.length, 2);
  assert.ok(events.every((event) => event.kind === "actual"));
  assert.equal(changes.trackingStartedAt, baseline.trackingStartedAt);
});

test("persists local assistant event metadata without storing prompt text", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "mopa-event-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const event = await recordBrainEvent(root, {
    type: "skill_used",
    skillIds: ["02-specialized-skills/testing-and-verification.md"],
    regionIds: ["debugging-testing"],
    details: { retrievedFiles: ["02-specialized-skills/testing-and-verification.md"] }
  });
  assert.equal(event.kind, "actual");
  assert.deepEqual(event.regionIds, ["debugging-testing"]);
  assert.ok(!JSON.stringify(event).includes("secret user prompt"));
});
