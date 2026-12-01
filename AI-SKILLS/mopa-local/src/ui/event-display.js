export const EVENT_LABELS = {
  dashboard_started: "Brain dashboard opened",
  knowledge_indexed: "Knowledge index refreshed",
  skill_used: "Skills retrieved for an AI response",
  assistant_response_completed: "Assistant response completed",
  learning_record_created: "Unreviewed learning record saved",
  skill_added: "Skill file added",
  skill_updated: "Skill file updated",
  skill_removed: "Skill file removed",
  office_task_created: "Office task queued",
  office_task_started: "Office task started",
  office_task_completed: "Office task response completed",
  office_task_failed: "Office task failed",
  office_task_resumed: "Office task resumed",
  office_task_interrupted: "Office task interrupted",
  office_agent_started: "MOPA capability agent started work",
  office_collaboration_requested: "Agent requested task collaboration",
  office_collaboration_completed: "Agent collaboration completed",
  office_agent_message_created: "Agent message recorded",
  project_task_started: "Project task started",
  project_task_updated: "Project task updated",
  project_task_completed: "Project task completed",
  project_task_failed: "Project task failed",
  project_file_read: "Project file read",
  project_file_change_proposed: "Project file change proposed",
  project_file_changed: "Project file changed",
  project_file_added: "Project file added",
  project_file_deleted: "Project file deleted",
  project_command_started: "Project command started",
  project_command_completed: "Project command completed",
  project_test_completed: "Project test completed",
  project_agent_message: "Project agent message recorded",
  project_collaboration_started: "Project collaboration started",
  project_collaboration_completed: "Project collaboration completed"
};

export function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function regionEventIds(event) {
  return Array.isArray(event.regionIds) ? event.regionIds : [];
}

export function eventSummary(event) {
  if (event.type === "skill_used") {
    const count = event.skillIds?.length || 0;
    return count ? `${count} mapped skill${count === 1 ? "" : "s"} activated` : "Relevant knowledge retrieved";
  }
  if (event.type === "knowledge_indexed") {
    return `${event.details?.markdownFiles ?? "Knowledge"} files indexed`;
  }
  if (event.type === "learning_record_created") return "Draft saved to unreviewed inbox";
  if (event.type === "skill_added" || event.type === "skill_updated") {
    return event.details?.title || EVENT_LABELS[event.type];
  }
  if (event.type === "office_task_created" || event.type === "office_task_started"
    || event.type === "office_task_completed" || event.type === "office_task_failed") {
    return event.details?.taskId || EVENT_LABELS[event.type];
  }
  if (event.type === "office_agent_message_created") {
    return `${event.details?.type?.replaceAll("_", " ") || "Agent message"} recorded`;
  }
  if (event.type.startsWith("project_")) {
    const details = event.details || event;
    return details.summary || details.filePath || details.commandLabel || details.taskId
      || EVENT_LABELS[event.type];
  }
  return EVENT_LABELS[event.type] || event.type.replaceAll("_", " ");
}
