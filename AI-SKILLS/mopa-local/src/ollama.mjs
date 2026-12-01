const DEFAULT_HOST = "http://127.0.0.1:11434";

function ollamaUrl(route) {
  const configuredHost = process.env.OLLAMA_HOST || DEFAULT_HOST;
  let baseUrl;
  try {
    baseUrl = new URL(configuredHost);
  } catch {
    throw new Error("OLLAMA_HOST must be a valid HTTP or HTTPS URL.");
  }
  if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
    throw new Error("OLLAMA_HOST must use HTTP or HTTPS.");
  }
  return new URL(route, baseUrl);
}

async function postJson(route, body) {
  let response;
  try {
    response = await fetch(ollamaUrl(route), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180000)
    });
  } catch (error) {
    throw new Error(`Cannot reach Ollama at ${process.env.OLLAMA_HOST || DEFAULT_HOST}: ${error.message}`);
  }

  const responseText = await response.text();
  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error(`Ollama returned invalid JSON (${response.status}): ${responseText.slice(0, 400)}`);
  }
  if (!response.ok) {
    throw new Error(`Ollama request failed (${response.status}): ${data.error || responseText}`);
  }
  return data;
}

export async function createEmbeddings(texts) {
  const model = process.env.MOPA_EMBED_MODEL || "nomic-embed-text";
  const result = await postJson("/api/embed", { model, input: texts });
  if (!Array.isArray(result.embeddings) || result.embeddings.some((vector) =>
    !Array.isArray(vector) || vector.length === 0 || vector.some((value) => !Number.isFinite(value))
  )) {
    throw new Error("Ollama returned an invalid embedding response.");
  }
  return result.embeddings;
}

export async function generateChat(messages) {
  const model = process.env.MOPA_CHAT_MODEL || "qwen3:4b";
  const result = await postJson("/api/chat", {
    model,
    messages,
    stream: false
  });
  const content = result.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Ollama returned an empty chat response.");
  }
  return content.trim();
}
