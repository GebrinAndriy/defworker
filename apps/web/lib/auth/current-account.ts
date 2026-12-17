import "server-only";
import { validateSession, type Account } from "@defworker/core";
import { createAccountRepository, createSessionRepository } from "@defworker/db";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { hashSecretToken } from "./secret-token";
import { readSessionCookie } from "./session-cookie";

// cache(): a page and its components share one lookup per request.
export const getCurrentAccount = cache(async (): Promise<Account | null> => {
  const token = await readSessionCookie();
  if (!token) return null;

  const db = getDb();
  const session = await validateSession(createSessionRepository(db), hashSecretToken(token), new Date());
  if (!session) return null;
  return createAccountRepository(db).findByUserId(session.userId);
});

export async function requireAccount(): Promise<Account> {
  const account = await getCurrentAccount();
  if (!account) redirect("/sign-in");
  return account;
}
