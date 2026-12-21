"use server";

import { RATE_LIMITS, normalizeEmail, signIn, startSession } from "@defworker/core";
import { createSessionRepository, createUserRepository } from "@defworker/db";
import { redirect } from "next/navigation";
import { scryptHasher } from "@/lib/auth/scrypt-hasher";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { clientIp, rateLimitMessage } from "@/lib/auth/rate-limit";
import { readSessionCookie, setSessionCookie } from "@/lib/auth/session-cookie";
import { signInSchema } from "@/lib/auth/sign-in-schema";
import { getDb } from "@/lib/db";

export type SignInState = { status: "idle" } | { status: "failed"; email: string; message: string };

const WRONG_DETAILS = "The email or password is wrong";

export async function signInAction(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "");
  const parsed = signInSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { status: "failed", email, message: parsed.error.issues[0]?.message ?? WRONG_DETAILS };

  const limited = await rateLimitMessage([
    { scope: "sign-in-ip", value: await clientIp(), rule: RATE_LIMITS.signInPerIp },
    { scope: "sign-in-email", value: normalizeEmail(parsed.data.email), rule: RATE_LIMITS.signInPerEmail },
  ]);
  if (limited) return { status: "failed", email, message: limited };

  const db = getDb();
  const user = await signIn({ users: createUserRepository(db), hasher: scryptHasher }, parsed.data.email, parsed.data.password);
  // One message for an unknown email and a wrong password, so the form does not reveal who has an account.
  if (!user) return { status: "failed", email, message: WRONG_DETAILS };

  const sessions = createSessionRepository(db);
  // Signing in from the demo replaces its session, so the old row should not outlive the cookie.
  const previous = await readSessionCookie();
  if (previous) await sessions.delete(hashSecretToken(previous));

  const { token, expiresAt } = await startSession(
    { sessions, generateToken: generateSecretToken, hashToken: hashSecretToken },
    user.userId,
    new Date(),
  );
  await setSessionCookie(token, expiresAt);
  redirect("/dashboard");
}
