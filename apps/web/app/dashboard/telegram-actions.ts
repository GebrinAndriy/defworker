"use server";

import { TELEGRAM_LINK_TTL_MS } from "@defworker/core";
import { createTelegramChatRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireAccount } from "@/lib/auth/current-account";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { telegramLinks, type TelegramLinks } from "@/lib/telegram/links";

export type TelegramLinkState = { status: "idle" } | { status: "ready"; links: TelegramLinks };

const chatIdSchema = z.coerce.number().int().refine(Number.isSafeInteger);

export async function createTelegramLinkAction(): Promise<TelegramLinkState> {
  const account = await requireAccount();
  const token = generateSecretToken();
  const now = new Date();
  await createTelegramChatRepository(getDb()).createLinkToken(account.agency.id, hashSecretToken(token), new Date(now.getTime() + TELEGRAM_LINK_TTL_MS), now);
  return { status: "ready", links: telegramLinks(getServerEnv().TELEGRAM_BOT_USERNAME, token) };
}

export async function disconnectTelegramAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const chatId = chatIdSchema.safeParse(formData.get("chatId"));
  if (!chatId.success) return;

  await createTelegramChatRepository(getDb()).disconnect(account.agency.id, chatId.data);
  refresh();
}
