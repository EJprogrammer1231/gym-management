import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadBrainData } from "./brain-data.mjs";
import { recordBrainEvent } from "./brain-data.mjs";
import { createOfficeRuntime } from "./office-runtime.mjs";
import { createProjectEventStore } from "./project-events.mjs";
import { createProjectRegistry } from "./project-registry.mjs";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const knowledgeRoot = path.resolve(appRoot, "..");
const dataDirectory = path.join(appRoot, ".mopa");
const distDirectory = path.join(appRoot, "dist");
const port = Number(process.env.MOPA_PORT || 4174);
const host = process.env.MOPA_HOST || "127.0.0.1";
const maxRequestBytes = 16 * 1024;
const officeRuntime = createOfficeRuntime({
  dataDirectory,
  loadBrain: () => loadBrainData(knowledgeRoot, dataDirectory)
});
const projectRegistry = createProjectRegistry(dataDirectory);
const projectEventStore = createProjectEventStore({
  dataDirectory,
  listProjects: () => projectRegistry.listProjects(),
  getProject: (projectId) => projectRegistry.getProject(projectId),
  recordEvent: recordBrainEvent
});
const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".ico", "image/x-icon"],
  [".woff2", "font/woff2"]
]);

function sendJson(response, status, data) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(JSON.stringify(data));
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function readJsonBody(request) {
  const contentType = request.headers["content-type"]?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw httpError(415, "Content-Type must be application/json.");
  }
  const contentLength = Number(request.headers["content-length"] || 0);
  if (contentLength > maxRequestBytes) {
    throw httpError(413, `Request body exceeds ${maxRequestBytes} bytes.`);
  }

  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body, "utf8") > maxRequestBytes) {
      throw httpError(413, `Request body exceeds ${maxRequestBytes} bytes.`);
    }
  }
  try {
    return JSON.parse(body);
  } catch {
    throw httpError(400, "Request body must contain valid JSON.");
  }
}

async function loadDashboardData() {
  await startupPromise;
  const brain = await loadBrainData(knowledgeRoot, dataDirectory);
  const projects = await projectRegistry.listProjects();
  const projectEvents = await projectEventStore.listRecentAll();
  return {
    ...brain,
    projects,
    projectEvents,
    office: await officeRuntime.getState(brain)
  };
}

function requireLoopbackRequest(request) {
  const address = request.socket.remoteAddress;
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address)) {
    throw httpError(403, "Project APIs are available only from this computer.");
  }
}

async function serveStatic(request, response, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendJson(response, 400, { error: "Malformed URL path." });
    return;
  }
  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const absolutePath = path.resolve(distDirectory, relativePath);
  if (absolutePath !== distDirectory && !absolutePath.startsWith(`${distDirectory}${path.sep}`)) {
    sendJson(response, 403, { error: "Path is outside the static asset directory." });
    return;
  }

  let filePath = absolutePath;
  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) filePath = path.join(filePath, "index.html");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    filePath = path.join(distDirectory, "index.html");
  }

  try {
    const content = await readFile(filePath);
    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, {
      "content-type": mimeTypes.get(extension) || "application/octet-stream",
      "cache-control": extension === ".html" ? "no-cache" : "public, max-age=3600",
      "x-content-type-options": "nosniff"
    });
    if (request.method === "HEAD") response.end();
    else response.end(content);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    sendJson(response, 404, { error: "Dashboard build not found. Run `npm run build` first." });
  }
}

async function serveEventStream(request, response) {
  const initialData = await loadDashboardData();
  const seenIds = new Set(initialData.events.map((event) => event.id));

  response.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "x-accel-buffering": "no"
  });
  response.write(`data: ${JSON.stringify({ type: "stream_ready", timestamp: new Date().toISOString() })}\n\n`);

  let polling = false;
  const timer = setInterval(async () => {
    if (polling || response.destroyed) return;
    polling = true;
    try {
      const data = await loadDashboardData();
      for (const event of data.events) {
        if (seenIds.has(event.id)) continue;
        response.write(`data: ${JSON.stringify(event)}\n\n`);
        seenIds.add(event.id);
      }
      while (seenIds.size > 1000) seenIds.delete(seenIds.values().next().value);
      response.write(": keep-alive\n\n");
    } catch (error) {
      response.write(`event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`);
    } finally {
      polling = false;
    }
  }, 1800);

  request.on("close", () => clearInterval(timer));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${host}:${port}`);
  if (!["GET", "HEAD", "POST"].includes(request.method)) {
    sendJson(response, 405, { error: "Only GET, HEAD, and supported POST requests are accepted." });
    return;
  }

  try {
    if (request.method === "GET" && url.pathname === "/api/projects") {
      requireLoopbackRequest(request);
      sendJson(response, 200, { projects: await projectRegistry.listProjects() });
      return;
    }
    if (request.method === "POST" && url.pathname === "/api/projects") {
      requireLoopbackRequest(request);
      const body = await readJsonBody(request);
      await startupPromise;
      const project = await projectRegistry.registerProject(body);
      sendJson(response, 201, { project });
      return;
    }
    const projectEventsMatch = url.pathname.match(/^\/api\/projects\/([^/]+)\/events$/);
    if (projectEventsMatch) {
      requireLoopbackRequest(request);
      let projectId;
      try {
        projectId = decodeURIComponent(projectEventsMatch[1]);
      } catch {
        throw httpError(400, "Malformed project identifier.");
      }
      if (request.method === "GET") {
        sendJson(response, 200, {
          events: await projectEventStore.listRecent(projectId)
        });
        return;
      }
      if (request.method === "POST") {
        const body = await readJsonBody(request);
        const brain = await loadDashboardData();
        const result = await projectEventStore.append(projectId, body, brain);
        sendJson(response, 202, result);
        return;
      }
    }
    if (request.method === "POST" && url.pathname === "/api/tasks") {
      const body = await readJsonBody(request);
      await startupPromise;
      const brain = await loadBrainData(knowledgeRoot, dataDirectory);
      const task = await officeRuntime.submitTask(brain, body);
      sendJson(response, 202, { task });
      return;
    }
    const resumeMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)\/resume$/);
    if (request.method === "POST" && resumeMatch) {
      const body = await readJsonBody(request);
      if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length > 0) {
        throw httpError(400, "Task resume requests must use an empty JSON object.");
      }
      await startupPromise;
      const brain = await loadBrainData(knowledgeRoot, dataDirectory);
      const task = await officeRuntime.resumeTask(brain, decodeURIComponent(resumeMatch[1]));
      sendJson(response, 202, { task });
      return;
    }
    if (url.pathname === "/api/brain") {
      sendJson(response, 200, await loadDashboardData());
      return;
    }
    if (url.pathname === "/api/events") {
      await serveEventStream(request, response);
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      sendJson(response, 404, { error: "Unknown API endpoint." });
      return;
    }
    await serveStatic(request, response, url.pathname);
  } catch (error) {
    console.error(`MOPA dashboard request failed: ${error.message}`);
    if (!response.headersSent) {
      const status = Number.isInteger(error.status) ? error.status : 500;
      const message = status < 500 ? error.message : "Unable to process the MOPA office request.";
      sendJson(response, status, { error: message });
    }
    else response.end();
  }
});

const startupPromise = loadBrainData(knowledgeRoot, dataDirectory).then((brain) =>
  officeRuntime.recover(brain)
);

server.listen(port, host, () => {
  console.log(`MOPA brain dashboard API listening at http://${host}:${port}`);
  void startupPromise.then(() => recordBrainEvent(dataDirectory, {
    type: "dashboard_started",
    source: "mopa-dashboard",
    details: { host, port }
  })).catch((error) => console.error(`MOPA dashboard startup failed: ${error.message}`));
});

server.on("error", (error) => {
  console.error(`MOPA dashboard server failed: ${error.message}`);
  process.exitCode = 1;
});
