import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SKIP_DIRECTORIES = new Set([".git", ".mopa", "node_modules", "12-archive"]);
const CACHE_VERSION = 1;
const MAX_CHUNK_CHARS = 1600;

function hashText(text) {
  return createHash("sha256").update(text).digest("hex");
}

export function chunkMarkdown(markdown, maxChars = MAX_CHUNK_CHARS) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const chunks = [];
  let heading = "";
  let buffer = "";

  function flush() {
    const text = buffer.trim();
    if (text) chunks.push(text);
    buffer = heading;
  }

  for (const line of lines) {
    if (/^#{1,6}\s/.test(line)) {
      heading = line.trim();
      if (buffer.trim() && (buffer + "\n" + line).length > maxChars) flush();
    }

    if (line.length > maxChars) {
      if (buffer.trim()) flush();
      for (let offset = 0; offset < line.length; offset += maxChars) {
        const part = line.slice(offset, offset + maxChars);
        chunks.push([heading, part].filter(Boolean).join("\n"));
      }
      continue;
    }

    if (buffer && buffer.length + line.length + 1 > maxChars) flush();
    buffer = [buffer, line].filter(Boolean).join("\n");
  }

  flush();
  return chunks;
}

async function findMarkdownFiles(root, relativeDirectory = "") {
  const currentDirectory = path.join(root, relativeDirectory);
  const entries = await readdir(currentDirectory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRECTORIES.has(entry.name)) continue;
      const childPath = path.join(relativeDirectory, entry.name);
      files.push(...await findMarkdownFiles(root, childPath));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      files.push(path.join(relativeDirectory, entry.name));
    }
  }

  return files;
}

async function loadCache(cachePath) {
  try {
    const parsed = JSON.parse(await readFile(cachePath, "utf8"));
    if (parsed.version !== CACHE_VERSION || !Array.isArray(parsed.entries)) {
      throw new Error(`Unsupported or invalid MOPA index cache: ${cachePath}`);
    }
    return parsed.entries;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function buildKnowledgeIndex({
  knowledgeRoot,
  cachePath,
  embed,
  batchSize = 16
}) {
  const files = (await findMarkdownFiles(knowledgeRoot)).sort();
  const oldEntries = await loadCache(cachePath);
  const oldById = new Map(oldEntries.map((entry) => [entry.id, entry]));
  const chunks = [];

  for (const relativePath of files) {
    const absolutePath = path.join(knowledgeRoot, relativePath);
    const markdown = await readFile(absolutePath, "utf8");
    const pathFromRoot = relativePath.split(path.sep).join("/");
    const parts = chunkMarkdown(markdown);
    parts.forEach((text, index) => {
      chunks.push({
        id: `${pathFromRoot}#${index + 1}`,
        path: pathFromRoot,
        text,
        hash: hashText(text)
      });
    });
  }

  const missing = [];
  for (const chunk of chunks) {
    const cached = oldById.get(chunk.id);
    if (cached?.hash === chunk.hash && Array.isArray(cached.embedding)) {
      chunk.embedding = cached.embedding;
    } else {
      missing.push(chunk);
    }
  }

  for (let offset = 0; offset < missing.length; offset += batchSize) {
    const batch = missing.slice(offset, offset + batchSize);
    const vectors = await embed(batch.map((chunk) => chunk.text));
    if (vectors.length !== batch.length) {
      throw new Error("Embedding service returned a different number of vectors than requested.");
    }
    batch.forEach((chunk, index) => {
      if (!Array.isArray(vectors[index]) || vectors[index].length === 0 ||
          vectors[index].some((value) => !Number.isFinite(value))) {
        throw new Error(`Embedding service returned an invalid vector for ${chunk.id}.`);
      }
      chunk.embedding = vectors[index];
    });
  }

  const directory = path.dirname(cachePath);
  await mkdir(directory, { recursive: true });
  const temporaryPath = `${cachePath}.tmp`;
  await writeFile(temporaryPath, JSON.stringify({
    version: CACHE_VERSION,
    entries: chunks
  }), "utf8");
  await rename(temporaryPath, cachePath);

  return {
    entries: chunks,
    filesIndexed: files.length,
    embeddingsCreated: missing.length
  };
}

export function rankChunks(queryEmbedding, entries, limit = 5) {
  if (!Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
    throw new Error("Query embedding must be a non-empty vector.");
  }

  const queryMagnitude = Math.sqrt(queryEmbedding.reduce((sum, value) => sum + value * value, 0));
  if (!queryMagnitude) throw new Error("Query embedding has zero magnitude.");

  return entries
    .map((entry) => {
      if (!Array.isArray(entry.embedding) || entry.embedding.length !== queryEmbedding.length) {
        throw new Error(`Invalid embedding dimensions in knowledge entry: ${entry.id}`);
      }
      let dot = 0;
      let magnitude = 0;
      for (let index = 0; index < queryEmbedding.length; index += 1) {
        dot += queryEmbedding[index] * entry.embedding[index];
        magnitude += entry.embedding[index] * entry.embedding[index];
      }
      const score = magnitude ? dot / (queryMagnitude * Math.sqrt(magnitude)) : 0;
      return { ...entry, score };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}
