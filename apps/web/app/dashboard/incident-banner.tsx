"use client";

import { useEffect, useState } from "react";
import type { OpenIncident } from "./board";

function clock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function IncidentBanner({ incident, alerted, onOpen }: { incident: OpenIncident; alerted: boolean; onOpen: () => void }) {
  const startedAt = new Date(incident.startedAt).getTime();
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
    <section className="incident" aria-label={`${incident.siteName} is down`}>
      <span className="incident__pulse" aria-hidden="true" />
      <div className="incident__text">
        <b>{incident.siteName} is down</b>
        <span>
          Confirmed by a second check: {incident.cause}.{alerted ? " Your team has been alerted." : ""}
        </span>
      </div>
      {/* The timer starts after hydration, so the server and the browser render the same first frame. */}
      <span className="incident__timer mono">{now === null ? "--:--" : clock(Math.max(0, Math.floor((now - startedAt) / 1000)))}</span>
      <button className="btn btn--danger" type="button" onClick={onOpen}>
        Open incident
      </button>
    </section>
  );
}
