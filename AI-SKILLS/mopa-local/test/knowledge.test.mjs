import test from "node:test";
import assert from "node:assert/strict";
import { chunkMarkdown, rankChunks } from "../src/knowledge.mjs";

test("chunks Markdown while preserving headings and respecting the configured size", () => {
  const chunks = chunkMarkdown("# Brain\n\nFirst paragraph.\n\n## Memory\n\nSecond paragraph.", 35);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.some((chunk) => chunk.includes("# Brain")));
  assert.ok(chunks.some((chunk) => chunk.includes("## Memory")));
  assert.ok(chunks.every((chunk) => chunk.length <= 35));
});

test("ranks relevant vectors by cosine similarity", () => {
  const entries = [
    { id: "unrelated", embedding: [0, 1] },
    { id: "related", embedding: [1, 0] },
    { id: "partial", embedding: [1, 1] }
  ];
  const result = rankChunks([1, 0], entries, 2);
  assert.deepEqual(result.map((entry) => entry.id), ["related", "partial"]);
});

test("rejects embedding vectors with mismatched dimensions", () => {
  assert.throws(
    () => rankChunks([1, 0], [{ id: "broken", embedding: [1] }]),
    /Invalid embedding dimensions/
  );
});
