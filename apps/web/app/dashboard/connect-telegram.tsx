"use client";

import { useActionState } from "react";
import { createTelegramLinkAction, type TelegramLinkState } from "./telegram-actions";

const initialState: TelegramLinkState = { status: "idle" };

export function ConnectTelegram() {
  const [state, formAction, pending] = useActionState(createTelegramLinkAction, initialState);

  return (
    <form className="stack-form" action={formAction}>
      <button className="btn btn--ghost" type="submit" disabled={pending}>
        {pending ? "Making a link…" : state.status === "ready" ? "Make a new link" : "Connect Telegram"}
      </button>
      {state.status === "error" ? (
        <p className="alert" role="alert">
          {state.message}
        </p>
      ) : null}
      {state.status === "ready" ? (
        <p className="notice notice--info" role="status">
          <a href={state.links.privateChat} target="_blank" rel="noreferrer">
            Open the bot and press Start
          </a>{" "}
          or{" "}
          <a href={state.links.group} target="_blank" rel="noreferrer">
            add it to a group
          </a>
          . The link works once, within 15 minutes.
        </p>
      ) : null}
    </form>
  );
}
