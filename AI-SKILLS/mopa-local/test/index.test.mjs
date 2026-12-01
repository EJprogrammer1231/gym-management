import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildKnowledgeIndex } from "../src/knowledge.mjs";

test("indexes Markdown, skips archived knowledge, and reuses unchanged embeddings", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "mopa-index-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const knowledgeRoot = path.join(root, "knowledge");
  const cachePath = path.join(root, ".mopa", "index.json");
  await mkdir(path.join(knowledgeRoot, "12-archive"), { recursive: true });
  await writeFile(path.join(knowledgeRoot, "guide.md"), "# Guide\n\nUseful facts.", "utf8");
  await writeFile(path.join(knowledgeRoot, "12-archive", "old.md"), "Deprecated text.", "utf8");

  let embeddingCalls = 0;
  const embed = async (texts) => {
    embeddingCalls += 1;
    return texts.map(() => [1, 0]);
  };
  const first = await buildKnowledgeIndex({ knowledgeRoot, cachePath, embed });
  assert.equal(first.filesIndexed, 1);
  assert.equal(first.embeddingsCreated, first.entries.length);
  assert.equal(embeddingCalls, 1);
  assert.ok(first.entries.every((entry) => entry.path === "guide.md"));

  const second = await buildKnowledgeIndex({ knowledgeRoot, cachePath, embed });
  assert.equal(second.embeddingsCreated, 0);
  assert.equal(embeddingCalls, 1);
  assert.equal(JSON.parse(await readFile(cachePath, "utf8")).entries.length, second.entries.length);

  await writeFile(path.join(knowledgeRoot, "guide.md"), "# Guide\n\nUpdated facts.", "utf8");
  const third = await buildKnowledgeIndex({ knowledgeRoot, cachePath, embed });
  assert.equal(third.embeddingsCreated, third.entries.length);
  assert.equal(embeddingCalls, 2);
});
