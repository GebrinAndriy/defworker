"use client";

import { useActionState } from "react";
import { setReportEmailAction, type ReportEmailState } from "./report-actions";

const initialState: ReportEmailState = { status: "idle" };

export function ReportEmailForm({ clientId, clientName, email }: { clientId: string; clientName: string; email: string | null }) {
  const [state, formAction, pending] = useActionState(setReportEmailAction, initialState);
  const fieldId = `report-email-${clientId}`;
  const hintId = `${fieldId}-hint`;
  const hint = state.status === "invalid" ? state.message : state.status === "saved" ? (state.email ? "Saved. The next report goes out at 07:00 UTC." : "Weekly email turned off.") : "Leave empty to turn the weekly email off.";

  return (
    <form className="report-email" action={formAction}>
      <input type="hidden" name="clientId" value={clientId} />
      <label className="visually-hidden" htmlFor={fieldId}>
        Weekly report email for {clientName}
      </label>
      <input
        id={fieldId}
        name="email"
        type="email"
        autoComplete="off"
        spellCheck={false}
        maxLength={254}
        placeholder="client@example.com"
        defaultValue={state.status === "idle" ? (email ?? "") : state.email}
        aria-invalid={state.status === "invalid"}
        aria-describedby={hintId}
      />
      <button className="btn btn--ghost btn--small" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
      <p className={state.status === "invalid" ? "field__hint is-error" : "field__hint"} id={hintId} aria-live="polite">
        {hint}
      </p>
    </form>
  );
}
