"use client";

import type { Client } from "@defworker/core";
import { useActionState } from "react";
import { addSiteAction, type SiteFormState } from "./site-actions";

const initialState: SiteFormState = { status: "idle" };

export function AddSiteForm({ clients }: { clients: Pick<Client, "id" | "name">[] }) {
  const [state, formAction, pending] = useActionState(addSiteAction, initialState);
  const error = state.status === "error" ? state : null;

  return (
    <form action={formAction} aria-labelledby="add-site-title">
      <h3 id="add-site-title">Add a site</h3>

      <label htmlFor="site-client">Client</label>
      <select id="site-client" name="clientId" required defaultValue={error?.values.clientId ?? clients[0]?.id}>
        {clients.map((client) => (
          <option key={client.id} value={client.id}>
            {client.name}
          </option>
        ))}
      </select>

      <label htmlFor="site-url">Address</label>
      <input id="site-url" name="url" required inputMode="url" placeholder="northlane.studio" maxLength={2048} defaultValue={error?.values.url} aria-invalid={Boolean(error)} aria-describedby="site-error" />

      <label htmlFor="site-name">Name (optional)</label>
      <input id="site-name" name="name" maxLength={80} placeholder="Main shop" defaultValue={error?.values.name} />

      <p id="site-error" role={error ? "alert" : undefined}>
        {error?.message}
      </p>
      <button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add site"}
      </button>
    </form>
  );
}
