import { describeCause, formatDuration, formatUtcMinute, type IncidentRecord } from "@defworker/core";

const SHOWN = 10;

export function IncidentList({ incidents, now }: { incidents: IncidentRecord[]; now: Date }) {
  if (incidents.length === 0) return <p>No incidents in the last 30 days.</p>;

  return (
    <ul>
      {incidents.slice(0, SHOWN).map((incident) => {
        const duration = formatDuration((incident.resolvedAt ?? now).getTime() - incident.startedAt.getTime());
        return (
          <li key={incident.id}>
            <strong>{incident.siteName}</strong> <span>{incident.resolvedAt ? `Down for ${duration}` : `Down for ${duration} so far`}</span>{" "}
            <span>
              from <time dateTime={incident.startedAt.toISOString()}>{formatUtcMinute(incident.startedAt)}</time>: {describeCause(incident.cause)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
