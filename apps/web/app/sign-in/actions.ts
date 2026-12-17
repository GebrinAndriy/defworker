"use server";

import { signIn, startSession } from "@defworker/core";
import { createSessionRepository, createUserRepository } from "@defworker/db";
import { redirect } from "next/navigation";
import { scryptHasher } from "@/lib/auth/scrypt-hasher";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { setSessionCookie } from "@/lib/auth/session-cookie";
import { signInSchema } from "@/lib/auth/sign-in-schema";
import { getDb } from "@/lib/db";

export type SignInState = { status: "idle" } | { status: "failed"; email: string; message: string };

const WRONG_DETAILS = "The email or password is wrong";

export async function signInAction(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "");
  const parsed = signInSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { status: "failed", email, message: parsed.error.issues[0]?.message ?? WRONG_DETAILS };

  const db = getDb();
  const user = await signIn({ users: createUserRepository(db), hasher: scryptHasher }, parsed.data.email, parsed.data.password);
  // One message for an unknown email and a wrong password, so the form does not reveal who has an account.
  if (!user) return { status: "failed", email, message: WRONG_DETAILS };

  const { token, expiresAt } = await startSession(
    { sessions: createSessionRepository(db), generateToken: generateSecretToken, hashToken: hashSecretToken },
    user.userId,
    new Date(),
  );
  await setSessionCookie(token, expiresAt);
  redirect("/dashboard");
}
