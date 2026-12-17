"use server";

import { createSessionRepository } from "@defworker/db";
import { redirect } from "next/navigation";
import { hashSecretToken } from "@/lib/auth/secret-token";
import { clearSessionCookie, readSessionCookie } from "@/lib/auth/session-cookie";
import { getDb } from "@/lib/db";

export async function signOutAction(): Promise<void> {
  const token = await readSessionCookie();
  // Deleting the row ends the session for good, even if someone kept a copy of the cookie.
  if (token) await createSessionRepository(getDb()).delete(hashSecretToken(token));
  await clearSessionCookie();
  redirect("/sign-in");
}
