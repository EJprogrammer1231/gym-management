export function createOfficeAgents(brain, state = {}) {
  if (!brain || !Array.isArray(brain.regions)) return [];

  const tasks = state.tasks || [];
  const interactions = state.interactions || [];
  const agentStates = state.agentStates || {};

  return brain.regions.map((region) => {
    const agentId = `mopa:${region.id}`;
    const skills = brain.skills.filter((skill) => skill.region === region.id);
    const runtime = agentStates[agentId] || { status: "idle", currentTaskId: null };
    const currentTask = tasks.find((task) => task.id === runtime.currentTaskId) || null;
    const relatedInteractions = interactions.filter((interaction) =>
      interaction.participantAgentIds.includes(agentId)
    );
    const pastTasks = tasks
      .filter((task) =>
        task.status === "completed"
        && (task.assignedAgentId === agentId || relatedInteractions.some((item) => item.taskId === task.id))
      )
      .slice(-5)
      .reverse()
      .map((task) => ({
        taskId: task.id,
        title: task.title,
        status: task.status,
        completedAt: task.completedAt,
        source: "recorded-local-task"
      }));
    const collaborators = [...new Set(relatedInteractions
      .flatMap((interaction) => interaction.participantAgentIds)
      .filter((participantId) => participantId !== agentId))];
    const workload = tasks.filter((task) =>
      task.assignedAgentId === agentId && ["queued", "running", "paused", "interrupted"].includes(task.status)
    ).length;

    return {
      id: agentId,
      displayName: `MOPA ${region.name.replace(/\s+Intelligence$/, "")} Agent`,
      role: region.name,
      department: region.id,
      region,
      avatar: region.icon,
      runtimeIdentity: "mopa-local-ollama",
      profileSource: "mopa-local-agent-registry",
      modelRef: brain.models.chat,
      skillIds: skills.map((skill) => skill.id),
      skills,
      status: runtime.status,
      availability: ["working", "collaborating"].includes(runtime.status) ? "busy" : "available",
      currentTaskId: currentTask?.id || null,
      currentTask,
      workload,
      personality: null,
      behaviorPolicy: {
        autonomy: "task-triggered",
        collaboration: "contextual-request-only",
        socialActivity: "disabled-without-work-context"
      },
      memory: pastTasks,
      collaboratorIds: collaborators,
      lastActivityAt: runtime.lastActivityAt || null
    };
  });
}
