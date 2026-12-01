import { randomUUID } from "node:crypto";
import { mkdir, readFile, realpath, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export const PROJECT_EXECUTION_MODES = Object.freeze([
  "mopa-workspace",
  "copilot-events",
  "observe-only"
]);

function createRegistryError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function emptyRegistry() {
  return { version: 1, projects: [] };
}

function normalizeRoot(root) {
  return process.platform === "win32" ? root.toLowerCase() : root;
}

export function createProjectRegistry(dataDirectory) {
  const registryPath = path.join(dataDirectory, "projects.json");
  let writeQueue = Promise.resolve();

  async function readRegistry() {
    try {
      const registry = JSON.parse(await readFile(registryPath, "utf8"));
      if (registry?.version !== 1 || !Array.isArray(registry.projects)) {
        throw new Error("The saved project registry has an unsupported or invalid format.");
      }
      return registry;
    } catch (error) {
      if (error.code === "ENOENT") return emptyRegistry();
      throw error;
    }
  }

  function mutateRegistry(mutator) {
    const operation = writeQueue.then(async () => {
      const registry = await readRegistry();
      const result = await mutator(registry);
      await mkdir(dataDirectory, { recursive: true });
      const temporaryPath = `${registryPath}.${process.pid}.tmp`;
      await writeFile(temporaryPath, JSON.stringify(registry), "utf8");
      await rename(temporaryPath, registryPath);
      return result;
    });
    writeQueue = operation.then(() => undefined, () => undefined);
    return operation;
  }

  async function listProjects() {
    await writeQueue;
    const registry = await readRegistry();
    return registry.projects.map((project) => ({ ...project }));
  }

  async function getProject(projectId) {
    const projects = await listProjects();
    return projects.find((project) => project.id === projectId) || null;
  }

  async function registerProject(input) {
    const name = typeof input?.name === "string" ? input.name.trim() : "";
    const requestedRoot = typeof input?.rootPath === "string" ? input.rootPath.trim() : "";
    const mode = input?.mode;
    if (!name || name.length > 80) {
      throw createRegistryError("Project name must contain 1–80 characters.");
    }
    if (!requestedRoot || requestedRoot.length > 1024 || !path.isAbsolute(requestedRoot)) {
      throw createRegistryError("Project folder must be an absolute path.");
    }
    if (!PROJECT_EXECUTION_MODES.includes(mode)) {
      throw createRegistryError("Select a supported project execution mode.");
    }

    let rootPath;
    try {
      rootPath = await realpath(requestedRoot);
      if (!(await stat(rootPath)).isDirectory()) {
        throw createRegistryError("The selected project path is not a folder.");
      }
    } catch (error) {
      if (error.status) throw error;
      if (error.code === "ENOENT" || error.code === "ENOTDIR") {
        throw createRegistryError("Project folder does not exist.");
      }
      throw error;
    }

    return mutateRegistry((registry) => {
      const duplicate = registry.projects.find((project) =>
        normalizeRoot(project.rootPath) === normalizeRoot(rootPath)
      );
      if (duplicate) throw createRegistryError(`This folder is already registered as ${duplicate.name}.`, 409);

      const project = {
        id: randomUUID(),
        name,
        rootPath,
        mode,
        approvalPolicy: "confirm-each",
        registeredAt: new Date().toISOString()
      };
      registry.projects.push(project);
      return { ...project };
    });
  }

  return { listProjects, getProject, registerProject };
}
