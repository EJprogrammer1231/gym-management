import { createHash, randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const REGION_DEFINITIONS = [
  { id: "frontend", name: "Frontend Intelligence", color: "#78b8ad", icon: "FE" },
  { id: "backend", name: "Backend Intelligence", color: "#7fa6c3", icon: "BE" },
  { id: "database", name: "Database Intelligence", color: "#ac9ac3", icon: "DB" },
  { id: "architecture", name: "Software Architecture", color: "#7daf93", icon: "SA" },
  { id: "problem-solving", name: "Problem Solving", color: "#c4a679", icon: "PS" },
  { id: "code-analysis", name: "Code Analysis", color: "#7ca9c1", icon: "CA" },
  { id: "debugging-testing", name: "Debugging & Testing", color: "#c18da5", icon: "DT" },
  { id: "security-optimization", name: "Security & Optimization", color: "#9a8fbd", icon: "SO" }
];

const CATALOG_DIRECTORIES = [
  "01-universal-skills",
  "02-specialized-skills",
  "03-technology-adapters",
  ".agents/skills"
];

const SKIP_DIRECTORIES = new Set([".git", ".mopa", "node_modules", "12-archive"]);

function hashText(text) {
  return createHash("sha256").update(text).digest("hex");
}

function toPosixPath(value) {
  return value.split(path.sep).join("/");
}

export function regionForSkill(skillPath) {
  const pathLower = skillPath.toLowerCase();
  if (/frontend|react/.test(pathLower)) return "frontend";
  if (/node-express|production-deployment|technology-adapters\/deployment/.test(pathLower)) return "backend";
  if (/mongodb|persistent-project-memory/.test(pathLower)) return "database";
  if (/system-design|architecture/.test(pathLower)) return "architecture";
  if (/requirements|client-discovery|proposal|solution-expansion|feature-development|mopa-brain/.test(pathLower)) return "problem-solving";
  if (/testing-and-verification|bug-investigation|regression-tests/.test(pathLower)) return "debugging-testing";
  if (/security|knowledge-freshness|token-efficiency/.test(pathLower)) return "security-optimization";
  return "code-analysis";
}

async function findMarkdown(root, relativeDirectory) {
  const folder = path.join(root, relativeDirectory);
  let entries;
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const found = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRECTORIES.has(entry.name)) continue;
      found.push(...await findMarkdown(root, path.join(relativeDirectory, entry.name)));
    } else if (entry.isFile() && entry.name.endsWith(".md") && entry.name.toLowerCase() !== "readme.md") {
      found.push(path.join(relativeDirectory, entry.name));
    }
  }
  return found;
}

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return {};
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([a-zA-Z_-]+):\s*(.*?)\s*$/);
    if (field) fields[field[1]] = field[2].replace(/^["']|["']$/g, "");
  }
  return fields;
}

function titleFrom(markdown, fallback) {
  const heading = markdown.match(/^#\s+(.+)$/m);
  return heading?.[1]?.trim() || fallback;
}

async function readJsonLineFile(filePath) {
  try {
    const content = await readFile(filePath, "utf8");
    return content.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function readJsonFile(filePath) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function writeJsonAtomic(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(data), "utf8");
  await rename(temporaryPath, filePath);
}

async function appendJsonLine(filePath, record) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await appendFile(filePath, `${JSON.stringify(record)}\n`, "utf8");
}

export async function buildSkillCatalog(knowledgeRoot) {
  const indexText = await readFile(path.join(knowledgeRoot, "09-shared-knowledge", "skill-index.md"), "utf8");
  const approvedPaths = new Set([...indexText.matchAll(/`([^`]+\.md)`/g)].map((match) => match[1]));
  const filePaths = [];
  for (const directory of CATALOG_DIRECTORIES) {
    filePaths.push(...await findMarkdown(knowledgeRoot, directory));
  }

  const skills = [];
  for (const filePath of filePaths.sort()) {
    const relativePath = toPosixPath(filePath);
    const markdown = await readFile(path.join(knowledgeRoot, filePath), "utf8");
    const frontmatter = parseFrontmatter(markdown);
    const slug = path.basename(filePath, ".md");
    const title = titleFrom(markdown, frontmatter.title || frontmatter.name || slug);
    const description = frontmatter.description || markdown
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith("#") && !line.startsWith("---")) || "Reusable MOPA knowledge and workflow.";
    const status = relativePath.startsWith(".agents/skills/")
      ? "host-discovery-unverified"
      : approvedPaths.has(relativePath)
        ? "approved"
        : "unlisted";
    skills.push({
      id: relativePath,
      title,
      description,
      path: relativePath,
      region: regionForSkill(relativePath),
      status,
      hash: hashText(markdown),
      content: markdown
    });
  }

  return skills;
}

export function buildSkillRelationships(skills) {
  const relationships = [];
  const seen = new Set();
  const byPath = new Map(skills.map((skill) => [skill.path, skill]));

  function add(from, to, type) {
    if (from === to) return;
    const key = [from, to].sort().join("|") + `|${type}`;
    if (seen.has(key)) return;
    seen.add(key);
    relationships.push({ from, to, type });
  }

  for (const skill of skills) {
    const references = skill.content.match(/(?:[\w.-]+\/)*[\w.-]+\.md/g) || [];
    for (const reference of references) {
      const target = byPath.get(reference.replace(/^\.\//, ""));
      if (target) add(skill.id, target.id, "documented-reference");
    }
  }

  const groups = new Map();
  for (const skill of skills) {
    const members = groups.get(skill.region) || [];
    members.push(skill);
    groups.set(skill.region, members);
  }
  for (const members of groups.values()) {
    for (let index = 1; index < members.length; index += 1) {
      add(members[index - 1].id, members[index].id, "shared-capability-region");
    }
  }

  return relationships;
}

export async function recordBrainEvent(dataDirectory, {
  type,
  skillIds = [],
  regionIds = [],
  source = "local-assistant",
  details = {}
}) {
  const event = {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    type,
    kind: "actual",
    source,
    skillIds: [...new Set(skillIds)],
    regionIds: [...new Set(regionIds)],
    details
  };
  await appendJsonLine(path.join(dataDirectory, "brain-events.jsonl"), event);
  return event;
}

export async function ensureInventorySnapshot(dataDirectory, skills) {
  const statePath = path.join(dataDirectory, "brain-current.json");
  const snapshotPath = path.join(dataDirectory, "brain-snapshots.jsonl");
  const eventPath = path.join(dataDirectory, "brain-events.jsonl");
  const currentSkills = skills.map(({ id, title, path: filePath, region, status, hash }) => ({
    id, title, path: filePath, region, status, hash
  }));
  const previous = await readJsonFile(statePath);
  const timestamp = new Date().toISOString();

  if (!previous) {
    const baseline = {
      id: randomUUID(),
      timestamp,
      type: "baseline",
      kind: "snapshot",
      skills: currentSkills
    };
    await appendJsonLine(snapshotPath, baseline);
    await writeJsonAtomic(statePath, { skills: currentSkills, trackingStartedAt: timestamp });
    return { trackingStartedAt: timestamp, changes: [] };
  }

  const before = new Map(previous.skills.map((skill) => [skill.id, skill]));
  const after = new Map(currentSkills.map((skill) => [skill.id, skill]));
  const changes = [];

  for (const skill of currentSkills) {
    const old = before.get(skill.id);
    if (!old) changes.push({ type: "skill_added", skill });
    else if (old.hash !== skill.hash) changes.push({ type: "skill_updated", skill });
  }
  for (const oldSkill of previous.skills) {
    if (!after.has(oldSkill.id)) changes.push({ type: "skill_removed", skill: oldSkill });
  }

  if (changes.length) {
    for (const change of changes) {
      await appendJsonLine(eventPath, {
        id: randomUUID(),
        timestamp,
        type: change.type,
        kind: "actual",
        source: "filesystem-monitor",
        skillIds: [change.skill.id],
        details: { title: change.skill.title, path: change.skill.path, region: change.skill.region }
      });
    }
    await appendJsonLine(snapshotPath, {
      id: randomUUID(),
      timestamp,
      type: "skills_changed",
      kind: "snapshot",
      skills: currentSkills
    });
    await writeJsonAtomic(statePath, {
      skills: currentSkills,
      trackingStartedAt: previous.trackingStartedAt
    });
  }

  return { trackingStartedAt: previous.trackingStartedAt, changes };
}

export async function loadBrainData(knowledgeRoot, dataDirectory) {
  const skills = await buildSkillCatalog(knowledgeRoot);
  const inventory = await ensureInventorySnapshot(dataDirectory, skills);
  const allEvents = await readJsonLineFile(path.join(dataDirectory, "brain-events.jsonl"));
  const allSnapshots = await readJsonLineFile(path.join(dataDirectory, "brain-snapshots.jsonl"));
  const skillSummaries = skills.map(({ content, ...summary }) => summary);

  return {
    generatedAt: new Date().toISOString(),
    trackingStartedAt: inventory.trackingStartedAt,
    models: {
      chat: process.env.MOPA_CHAT_MODEL || "qwen3:4b",
      embedding: process.env.MOPA_EMBED_MODEL || "nomic-embed-text"
    },
    regions: REGION_DEFINITIONS,
    skills: skillSummaries,
    relationships: buildSkillRelationships(skills),
    events: allEvents.slice(-500),
    snapshots: allSnapshots.slice(-200)
  };
}

export { REGION_DEFINITIONS };
