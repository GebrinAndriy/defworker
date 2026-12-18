"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { OpenIncident } from "./board";
import { acknowledgeIncidentAction } from "./incident-actions";

function clock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function AcknowledgeButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn--ghost" type="submit" disabled={pending}>
      {pending ? "Acknowledging…" : "Acknowledge"}
    </button>
  );
}

export function IncidentBanner({ incident, readOnly, onOpen }: { incident: OpenIncident; readOnly: boolean; onOpen: () => void }) {
  const startedAt = new Date(incident.startedAt).getTime();
  const headline = incident.answering ? `${incident.siteName} answers again, checking once more` : `${incident.siteName} is down`;
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = requestAnimationFrame(tick);
    const id = setInterval(tick, 1000);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(id);
    };
  }, []);

  return (
    <section className={incident.acknowledged || incident.answering ? "incident is-ack" : "incident"} aria-label={headline}>
      <span className="incident__pulse" aria-hidden="true" />
      <div className="incident__text">
        <b>{headline}</b>
        <span>
          {incident.answering ? `It was down because ${incident.cause}. One more good check closes the incident.` : `Confirmed by a second check: ${incident.cause}.`}
          {incident.acknowledged ? ` Acknowledged by ${incident.acknowledged}.` : readOnly ? "" : " Your team has been alerted."}
        </span>
      </div>
      {/* The timer starts after hydration, so the server and the browser render the same first frame. */}
      <span className="incident__timer mono">{now === null ? "--:--" : clock(Math.max(0, Math.floor((now - startedAt) / 1000)))}</span>
      {incident.acknowledged ? (
        <button className="btn btn--ghost is-done" type="button" disabled>
          Acknowledged
        </button>
      ) : readOnly ? null : (
        <form action={acknowledgeIncidentAction}>
          <input type="hidden" name="incidentId" value={incident.id} />
          <AcknowledgeButton />
        </form>
      )}
      <button className="btn btn--danger" type="button" onClick={onOpen}>
        Open incident
      </button>
    </section>
  );
}
