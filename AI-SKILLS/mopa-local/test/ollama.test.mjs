import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createEmbeddings, generateChat } from "../src/ollama.mjs";

test("sends embedding and chat requests to the configured Ollama server", async (t) => {
  const requests = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const part of request) body += part;
    const parsedBody = JSON.parse(body);
    requests.push({ path: request.url, body: parsedBody });
    response.writeHead(200, { "content-type": "application/json" });
    if (request.url === "/api/embed") {
      response.end(JSON.stringify({ embeddings: parsedBody.input.map(() => [0.5, 0.5]) }));
    } else {
      response.end(JSON.stringify({ message: { content: "MOPA answer" } }));
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const address = server.address();
  const previousHost = process.env.OLLAMA_HOST;
  const previousChatModel = process.env.MOPA_CHAT_MODEL;
  const previousEmbedModel = process.env.MOPA_EMBED_MODEL;
  process.env.OLLAMA_HOST = `http://127.0.0.1:${address.port}`;
  process.env.MOPA_CHAT_MODEL = "test-chat";
  process.env.MOPA_EMBED_MODEL = "test-embed";
  t.after(() => {
    if (previousHost === undefined) delete process.env.OLLAMA_HOST;
    else process.env.OLLAMA_HOST = previousHost;
    if (previousChatModel === undefined) delete process.env.MOPA_CHAT_MODEL;
    else process.env.MOPA_CHAT_MODEL = previousChatModel;
    if (previousEmbedModel === undefined) delete process.env.MOPA_EMBED_MODEL;
    else process.env.MOPA_EMBED_MODEL = previousEmbedModel;
  });

  assert.deepEqual(await createEmbeddings(["one", "two"]), [[0.5, 0.5], [0.5, 0.5]]);
  assert.equal(await generateChat([{ role: "user", content: "hello" }]), "MOPA answer");
  assert.equal(requests[0].path, "/api/embed");
  assert.equal(requests[0].body.model, "test-embed");
  assert.equal(requests[1].path, "/api/chat");
  assert.equal(requests[1].body.model, "test-chat");
});
