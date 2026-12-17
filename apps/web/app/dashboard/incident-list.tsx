import { describeCause, formatDuration, formatUtcMinute, type IncidentRecord } from "@defworker/core";

const SHOWN = 10;

export function IncidentList({ incidents, now }: { incidents: IncidentRecord[]; now: Date }) {
  if (incidents.length === 0) return <p className="panel__empty">No incidents in the last 30 days.</p>;

  return (
    <ul className="incidents">
      {incidents.slice(0, SHOWN).map((incident) => {
        const duration = formatDuration((incident.resolvedAt ?? now).getTime() - incident.startedAt.getTime());
        return (
          <li key={incident.id} className={incident.resolvedAt ? "incident-row" : "incident-row is-open"}>
            <span>
              <b>{incident.siteName}</b> {incident.resolvedAt ? `was down for ${duration}` : `is down, for ${duration} so far`}
            </span>
            <time dateTime={incident.startedAt.toISOString()}>{formatUtcMinute(incident.startedAt)}</time>
            <span className="incident-row__cause">{describeCause(incident.cause)}</span>
          </li>
        );
      })}
    </ul>
  );
}
