"use client";

import type { Client } from "@defworker/core";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { NEW_CLIENT } from "@/lib/sites/schemas";
import { addSiteAction, type SiteFormState } from "./site-actions";

const initialState: SiteFormState = { status: "idle" };

interface Props {
  clients: Pick<Client, "id" | "name">[];
  limitReached: boolean;
  limit: number;
}

export function AddSiteDialog({ clients, limitReached, limit }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, pending] = useActionState(addSiteAction, initialState);
  const error = state.status === "error" ? state : null;
  const [clientId, setClientId] = useState(clients[0]?.id ?? NEW_CLIENT);
  const savedCount = state.status === "saved" ? state.count : 0;

  useEffect(() => {
    if (savedCount > 0) dialogRef.current?.close();
  }, [savedCount]);

  // Submitted by hand: a form `action` is reset after every submit, which would empty the fields after an error.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  };

  const open = () => {
    setClientId(clients[0]?.id ?? NEW_CLIENT);
    dialogRef.current?.showModal();
  };

  return (
    <>
      <button className="btn btn--primary" type="button" onClick={open} aria-haspopup="dialog">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 3v10M3 8h10" />
        </svg>
        Add site
      </button>

      <dialog
        ref={dialogRef}
        className="modal"
        aria-labelledby="add-site-title"
        // A click on the backdrop lands on the dialog element itself, outside its content box.
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      >
        <div className="modal__head">
          <h2 id="add-site-title">Add a site</h2>
          <button className="icon-btn" type="button" onClick={() => dialogRef.current?.close()} aria-label="Close">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        {limitReached ? (
          <p className="muted">The free plan covers {limit} sites. Remove one to add another.</p>
        ) : (
          // A new key after each add gives the next site an empty form.
          <form key={savedCount} className="stack-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="site-url">Address</label>
              <input id="site-url" name="url" type="text" autoComplete="off" spellCheck={false} required inputMode="url" placeholder="northlane.studio" maxLength={2048} aria-describedby="site-error" autoFocus />
            </div>

            <div className="field">
              <label htmlFor="site-name">Name (optional)</label>
              <input id="site-name" name="name" autoComplete="off" maxLength={80} placeholder="Main shop" />
            </div>

            <div className="field">
              <label htmlFor="site-client">Client</label>
              <select id="site-client" name="clientId" value={clientId} onChange={(event) => setClientId(event.target.value)}>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
                <option value={NEW_CLIENT}>New client…</option>
              </select>
            </div>

            {clientId === NEW_CLIENT ? (
              <div className="field">
                <label htmlFor="site-new-client">Client name</label>
                <input id="site-new-client" name="newClientName" autoComplete="off" required maxLength={80} placeholder="Harbour & Co" />
              </div>
            ) : (
              <input type="hidden" name="newClientName" value="" />
            )}

            <p className="field__hint" id="site-error" role={error ? "alert" : undefined}>
              {error?.message ?? "We check it every 5 minutes and alert you when it goes down."}
            </p>
            <div className="modal__actions">
              <button className="btn btn--ghost" type="button" onClick={() => dialogRef.current?.close()}>
                Cancel
              </button>
              <button className="btn btn--primary" type="submit" disabled={pending}>
                {pending ? "Adding…" : "Add site"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
