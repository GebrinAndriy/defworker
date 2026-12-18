"use client";

import type { Client } from "@defworker/core";
import { useActionState } from "react";
import { addSiteAction, type SiteFormState } from "./site-actions";

const initialState: SiteFormState = { status: "idle" };

export function AddSiteForm({ clients }: { clients: Pick<Client, "id" | "name">[] }) {
  const [state, formAction, pending] = useActionState(addSiteAction, initialState);
  const error = state.status === "error" ? state : null;

  return (
    <form className="stack-form" action={formAction} aria-labelledby="add-site-title">
      <h3 id="add-site-title">Add a site</h3>

      <div className="field">
        <label htmlFor="site-client">Client</label>
        <select id="site-client" name="clientId" required defaultValue={error?.values.clientId ?? clients[0]?.id}>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="site-url">Address</label>
        <input id="site-url" name="url" type="text" autoComplete="off" spellCheck={false} required inputMode="url" placeholder="northlane.studio" maxLength={2048} defaultValue={error?.values.url} aria-invalid={Boolean(error)} aria-describedby="site-error" />
      </div>

      <div className="field">
        <label htmlFor="site-name">Name (optional)</label>
        <input id="site-name" name="name" autoComplete="off" maxLength={80} placeholder="Main shop" defaultValue={error?.values.name} />
        <p className="field__hint" id="site-error" role={error ? "alert" : undefined}>
          {error?.message}
        </p>
      </div>
      <button className="btn btn--primary" type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add site"}
      </button>
    </form>
  );
}
