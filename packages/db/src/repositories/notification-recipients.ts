import { eq } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, agencyMembers, sites, telegramChats, users } from "../schema";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export type Recipient = { channel: "email" | "telegram"; recipient: string };

// Everyone in the site's agency gets an email and every chat it connected gets a message. The demo
// agency gets none: its sites are real, but nobody is behind its addresses.
export async function siteRecipients(tx: Database | Transaction, siteId: string): Promise<Recipient[]> {
  const [site] = await tx.select({ isDemo: agencies.isDemo }).from(sites).innerJoin(agencies, eq(agencies.id, sites.agencyId)).where(eq(sites.id, siteId));
  if (!site || site.isDemo) return [];

  const [members, chats] = await Promise.all([
    tx
      .select({ email: users.email })
      .from(sites)
      .innerJoin(agencyMembers, eq(agencyMembers.agencyId, sites.agencyId))
      .innerJoin(users, eq(users.id, agencyMembers.userId))
      .where(eq(sites.id, siteId)),
    tx.select({ chatId: telegramChats.chatId }).from(sites).innerJoin(telegramChats, eq(telegramChats.agencyId, sites.agencyId)).where(eq(sites.id, siteId)),
  ]);
  return [...members.map(({ email }) => ({ channel: "email" as const, recipient: email })), ...chats.map(({ chatId }) => ({ channel: "telegram" as const, recipient: String(chatId) }))];
}
