export interface ConnectedChat {
  chatId: number;
  title: string;
  connectedAt: Date;
}

export interface TelegramChatRepository {
  // Also drops the agency's expired links, so the table does not grow with abandoned ones.
  createLinkToken(agencyId: string, tokenHash: string, expiresAt: Date, now: Date): Promise<void>;
  listByAgency(agencyId: string): Promise<ConnectedChat[]>;
  // Scoped by agency, so a chat id from another agency disconnects nothing.
  disconnect(agencyId: string, chatId: number): Promise<boolean>;
}
