"use client";

import { useActionState } from "react";
import { addClientAction, type ClientFormState } from "./site-actions";

const initialState: ClientFormState = { status: "idle" };

export function AddClientForm() {
  const [state, formAction, pending] = useActionState(addClientAction, initialState);
  const error = state.status === "error" ? state : null;

  return (
    <form action={formAction} aria-labelledby="add-client-title">
      <h3 id="add-client-title">Add a client</h3>
      <label htmlFor="client-name">Client name</label>
      <input id="client-name" name="name" required maxLength={80} defaultValue={error?.name} aria-invalid={Boolean(error)} aria-describedby="client-name-error" />
      <p id="client-name-error" role={error ? "alert" : undefined}>
        {error?.message}
      </p>
      <button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add client"}
      </button>
    </form>
  );
}
