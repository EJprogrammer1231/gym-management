import { eventSummary, EVENT_LABELS, formatTime } from "./event-display.js";

export default function ActivityList({ events, empty }) {
  if (!events.length) return <p className="empty-note">{empty}</p>;
  return (
    <div className="activity-list">
      {events.map((event) => (
        <div className="activity-item" key={event.id}>
          <span className={`activity-event-icon event-${event.type}`} />
          <div className="activity-copy">
            <strong>{eventSummary(event)}</strong>
            <span>{EVENT_LABELS[event.type] || event.type.replaceAll("_", " ")}</span>
            {event.details?.recordPath && <code>{event.details.recordPath}</code>}
          </div>
          <time dateTime={event.timestamp}>{formatTime(event.timestamp)}</time>
        </div>
      ))}
    </div>
  );
}
