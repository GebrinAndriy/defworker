"use client";

import { useActionState, useEffect, useState } from "react";
import { createTelegramLinkAction, telegramLinkUsedAction, type TelegramLinkState } from "./telegram-actions";

const initialState: TelegramLinkState = { status: "idle" };
// The bot reads Telegram once a minute, so a few seconds between questions is plenty.
const POLL_MS = 4000;

type Wait = { linkId: string; outcome: "used" | "expired" };

export function ConnectTelegram({ hasChats }: { hasChats: boolean }) {
  const [state, formAction, pending] = useActionState(createTelegramLinkAction, initialState);
  const [finished, setFinished] = useState<Wait | null>(null);
  const link = state.status === "ready" ? state : null;
  const outcome = link && finished?.linkId === link.linkId ? finished.outcome : null;
  const waiting = link !== null && outcome === null;

  useEffect(() => {
    if (!link || outcome) return;
    let stopped = false;
    const timer = setInterval(async () => {
      if (Date.now() > link.expiresAt) {
        setFinished({ linkId: link.linkId, outcome: "expired" });
        return;
      }
      const used = await telegramLinkUsedAction(link.linkId).catch(() => false);
      if (used && !stopped) setFinished({ linkId: link.linkId, outcome: "used" });
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [link, outcome]);

  const label = pending ? "Making a link…" : waiting ? "Make a new link" : hasChats ? "Connect another chat" : "Connect Telegram";

  return (
    <div className="tg__connect">
      <div className="tg__actions">
        <form action={formAction}>
          <button className={waiting ? "btn btn--ghost btn--small" : "btn btn--primary btn--small"} type="submit" disabled={pending}>
            {label}
          </button>
        </form>
        {waiting ? (
          <>
            <a className="btn btn--primary btn--small" href={link.links.privateChat} target="_blank" rel="noreferrer">
              Open the bot
            </a>
            <a className="btn btn--ghost btn--small" href={link.links.group} target="_blank" rel="noreferrer">
              Add to a group
            </a>
          </>
        ) : null}
      </div>

      {state.status === "error" ? (
        <p className="alert" role="alert">
          {state.message}
        </p>
      ) : null}
      <p className="tg__status" role="status">
        {waiting ? (
          <>
            <span className="tg__dot" aria-hidden="true" />
            Press Start in Telegram. The chat shows up here within a minute; the link works once, for 15 minutes.
          </>
        ) : outcome === "used" ? (
          "Connected. Alerts go to this chat from now on."
        ) : outcome === "expired" ? (
          "The link expired. Make a new one to connect a chat."
        ) : null}
      </p>
    </div>
  );
}
