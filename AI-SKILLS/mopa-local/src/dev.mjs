import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const viteCli = path.join(appRoot, "node_modules", "vite", "bin", "vite.js");
const children = [];
let shuttingDown = false;

function stop(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null) child.kill();
  }
  process.exitCode = code;
}

function start(script, args = []) {
  const child = spawn(process.execPath, [script, ...args], {
    cwd: appRoot,
    stdio: "inherit",
    env: process.env
  });
  children.push(child);
  child.once("error", (error) => {
    console.error(`Unable to start ${script}: ${error.message}`);
    stop(1);
  });
  child.once("exit", (code) => {
    if (!shuttingDown) stop(code || 0);
  });
  return child;
}

process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));

start(path.join(appRoot, "src", "server.mjs"));
start(viteCli, ["--host", "127.0.0.1", "--port", "5173", "--strictPort"]);
