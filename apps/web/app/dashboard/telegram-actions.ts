"use server";

import { TELEGRAM_LINK_TTL_MS } from "@defworker/core";
import { createTelegramChatRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireAccount } from "@/lib/auth/current-account";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { DEMO_READ_ONLY } from "@/lib/auth/demo";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { telegramLinks, type TelegramLinks } from "@/lib/telegram/links";

// `linkId` is the token's hash: enough to ask whether the link was used, useless for connecting a chat.
export type TelegramLinkState = { status: "idle" } | { status: "ready"; links: TelegramLinks; linkId: string; expiresAt: number } | { status: "error"; message: string };

const chatIdSchema = z.coerce.number().int().refine(Number.isSafeInteger);
const linkIdSchema = z.string().regex(/^[0-9a-f]{64}$/);

export async function createTelegramLinkAction(): Promise<TelegramLinkState> {
  const account = await requireAccount();
  if (account.agency.isDemo) return { status: "error", message: DEMO_READ_ONLY };
  const token = generateSecretToken();
  const linkId = hashSecretToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TELEGRAM_LINK_TTL_MS);
  await createTelegramChatRepository(getDb()).createLinkToken(account.agency.id, linkId, expiresAt, now);
  return { status: "ready", links: telegramLinks(getServerEnv().TELEGRAM_BOT_USERNAME, token), linkId, expiresAt: expiresAt.getTime() };
}

// Polled by the open link; once the bot has used it, the dashboard is re-rendered with the new chat.
export async function telegramLinkUsedAction(linkId: string): Promise<boolean> {
  const account = await requireAccount();
  const parsed = linkIdSchema.safeParse(linkId);
  if (!parsed.success) return false;
  const used = !(await createTelegramChatRepository(getDb()).isLinkPending(account.agency.id, parsed.data));
  if (used) refresh();
  return used;
}

export async function disconnectTelegramAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const chatId = chatIdSchema.safeParse(formData.get("chatId"));
  if (!chatId.success || account.agency.isDemo) return;

  await createTelegramChatRepository(getDb()).disconnect(account.agency.id, chatId.data);
  refresh();
}
