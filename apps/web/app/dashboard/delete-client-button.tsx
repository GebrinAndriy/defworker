"use client";

import { useRef } from "react";
import { deleteClientAction } from "./client-actions";

export function DeleteClientButton({ clientId, clientName, siteCount }: { clientId: string; clientName: string; siteCount: number }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = `delete-client-${clientId}`;
  const sites = siteCount === 1 ? "its site" : siteCount > 1 ? `its ${siteCount} sites` : null;

  return (
    <>
      <button className="btn btn--quiet" type="button" onClick={() => dialogRef.current?.showModal()} aria-haspopup="dialog" aria-label={`Delete ${clientName}`}>
        Delete
      </button>
      <dialog ref={dialogRef} className="modal" aria-labelledby={titleId} onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
        <div className="modal__head">
          <h2 id={titleId}>Delete {clientName}?</h2>
        </div>
        <p className="modal__text">
          {sites ? `This deletes ${sites} with their check history, ` : "This deletes "}
          the client&apos;s status page and weekly report. It cannot be undone.
        </p>
        <form className="modal__actions" action={deleteClientAction} onSubmit={() => dialogRef.current?.close()}>
          <input type="hidden" name="clientId" value={clientId} />
          <button className="btn btn--ghost" type="button" onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
          <button className="btn btn--danger" type="submit">
            Delete client
          </button>
        </form>
      </dialog>
    </>
  );
}
