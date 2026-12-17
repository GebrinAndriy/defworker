import type { ConnectedChat } from "@defworker/core";
import { ConnectTelegram } from "./connect-telegram";
import { disconnectTelegramAction } from "./telegram-actions";

export function TelegramChats({ chats, readOnly }: { chats: ConnectedChat[]; readOnly: boolean }) {
  if (readOnly) return <p className="muted">Agencies connect their Telegram chats here and get an alert when a site goes down and when it is back.</p>;

  return (
    <>
      {chats.length === 0 ? (
        <p className="muted">Get alerts in Telegram, in a private chat or in your team&apos;s group.</p>
      ) : (
        <ul className="chats">
          {chats.map((chat) => (
            <li key={chat.chatId}>
              <strong>{chat.title}</strong>
              <form action={disconnectTelegramAction}>
                <input type="hidden" name="chatId" value={chat.chatId} />
                <button className="btn btn--quiet" type="submit" aria-label={`Disconnect ${chat.title}`}>
                  Disconnect
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <ConnectTelegram />
    </>
  );
}
