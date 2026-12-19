import type { ConnectedChat } from "@defworker/core";
import { TelegramMark } from "../components/telegram-mark";
import { ConnectTelegram } from "./connect-telegram";
import { disconnectTelegramAction } from "./telegram-actions";

const connectedDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function TelegramChats({ chats, readOnly }: { chats: ConnectedChat[]; readOnly: boolean }) {
  if (readOnly) return <p className="muted">Agencies connect their Telegram chats here and get an alert when a site goes down and when it is back.</p>;

  return (
    <div className="tg">
      <p className="tg__intro">An alert when a site goes down and another when it is back, in a private chat or your team&apos;s group.</p>
      {chats.length > 0 ? (
        <ul className="tg__chats">
          {chats.map((chat) => (
            <li key={chat.chatId}>
              <TelegramMark className="tg-mark" />
              <span className="tg__chat">
                <strong>{chat.title}</strong>
                <small>Connected {connectedDay.format(chat.connectedAt)}</small>
              </span>
              <form action={disconnectTelegramAction}>
                <input type="hidden" name="chatId" value={chat.chatId} />
                <button className="btn btn--quiet btn--small" type="submit" aria-label={`Disconnect ${chat.title}`}>
                  Disconnect
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : null}
      <ConnectTelegram hasChats={chats.length > 0} />
    </div>
  );
}
