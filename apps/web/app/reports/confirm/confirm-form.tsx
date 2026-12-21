"use client";

import { useActionState } from "react";
import { confirmReportEmailAction, type ConfirmReportState } from "./actions";

const initialState: ConfirmReportState = { status: "idle" };

export function ConfirmReportForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(confirmReportEmailAction, initialState);

  if (state.status === "confirmed") {
    return (
      <p className="notice" role="status">
        Done. <strong>{state.email}</strong> gets the weekly report on {state.clientName}&apos;s websites from {state.agencyName}, every Monday. To stop it, reply to any report and ask {state.agencyName}.
      </p>
    );
  }
  if (state.status === "invalid") {
    return (
      <p className="alert" role="alert">
        This link has expired or was already used. Ask the agency to send it again.
      </p>
    );
  }

  return (
    <form className="auth__form" action={formAction}>
      <input type="hidden" name="token" value={token} />
      <button className="btn btn--primary" type="submit" disabled={pending}>
        {pending ? "Confirming…" : "Yes, send me the reports"}
      </button>
    </form>
  );
}
