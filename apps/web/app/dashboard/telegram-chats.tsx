import type { ConnectedChat } from "@defworker/core";
import { ConnectTelegram } from "./connect-telegram";
import { disconnectTelegramAction } from "./telegram-actions";

export function TelegramChats({ chats }: { chats: ConnectedChat[] }) {
  return (
    <>
      {chats.length === 0 ? (
        <p>Get alerts in Telegram, in a private chat or in your team&apos;s group.</p>
      ) : (
        <ul>
          {chats.map((chat) => (
            <li key={chat.chatId}>
              <strong>{chat.title}</strong>
              <form action={disconnectTelegramAction}>
                <input type="hidden" name="chatId" value={chat.chatId} />
                <button type="submit" aria-label={`Disconnect ${chat.title}`}>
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
