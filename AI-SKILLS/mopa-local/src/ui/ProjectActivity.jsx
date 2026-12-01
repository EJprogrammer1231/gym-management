import { EVENT_LABELS, formatTime } from "./event-display.js";

function eventSummary(event) {
  if (event.summary) return event.summary;
  if (event.filePath) return event.filePath;
  if (event.commandLabel) return event.commandLabel;
  if (event.taskId) return `Task ${event.taskId}${event.status ? ` · ${event.status}` : ""}`;
  if (event.status) return `Status: ${event.status}`;
  return "Recorded project event";
}

export default function ProjectActivity({ events, empty, limit = 6 }) {
  const visibleEvents = events.slice(0, limit);
  if (!visibleEvents.length) return <p className="empty-note">{empty}</p>;

  return (
    <ol className="project-activity-feed">
      {visibleEvents.map((event) => (
        <li key={event.id}>
          <div className="project-activity-heading">
            <strong>{event.actorName || event.projectName}</strong>
            <time dateTime={event.timestamp}>{formatTime(event.timestamp)}</time>
          </div>
          <span>{EVENT_LABELS[event.type] || event.type.replaceAll("_", " ")}</span>
          <p>{eventSummary(event)}</p>
          {event.message && <blockquote>{event.message}</blockquote>}
          {event.projectName && <small>{event.projectName}</small>}
        </li>
      ))}
    </ol>
  );
}
