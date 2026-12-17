"use server";

import { startSession } from "@defworker/core";
import { createAccountRepository, createSessionRepository } from "@defworker/db";
import { redirect } from "next/navigation";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { setSessionCookie } from "@/lib/auth/session-cookie";
import { getDb } from "@/lib/db";

// Every visitor gets their own session on the one shared demo account, which is read-only.
export async function startDemoAction(): Promise<void> {
  const db = getDb();
  const userId = await createAccountRepository(db).findDemoUserId();
  if (!userId) redirect("/sign-in");

  const { token, expiresAt } = await startSession({ sessions: createSessionRepository(db), generateToken: generateSecretToken, hashToken: hashSecretToken }, userId, new Date());
  await setSessionCookie(token, expiresAt);
  redirect("/dashboard");
}
