import type { ConnectedChat } from "@defworker/core";
import { ConnectTelegram } from "./connect-telegram";
import { disconnectTelegramAction } from "./telegram-actions";

const connectedDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function TelegramMark() {
  return (
    <svg className="tg-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.7 4.3 3.4 11c-1.2.5-1.2 1.2-.2 1.5l4.4 1.4 1.7 5.2c.2.6.1.8.7.8.5 0 .7-.2 1-.5l2.2-2.1 4.5 3.3c.8.5 1.4.2 1.6-.8l2.9-13.8c.3-1.2-.5-1.8-1.5-1.3ZM8.9 13.6l9.6-6.1c.5-.3.9-.1.5.2l-8.2 7.4-.3 3.4-1.6-4.9Z" />
    </svg>
  );
}

export function TelegramChats({ chats, readOnly }: { chats: ConnectedChat[]; readOnly: boolean }) {
  if (readOnly) return <p className="muted">Agencies connect their Telegram chats here and get an alert when a site goes down and when it is back.</p>;

  return (
    <div className="tg">
      <p className="tg__intro">An alert when a site goes down and another when it is back, in a private chat or your team&apos;s group.</p>
      {chats.length > 0 ? (
        <ul className="tg__chats">
          {chats.map((chat) => (
            <li key={chat.chatId}>
              <TelegramMark />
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
