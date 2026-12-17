"use server";

import { confirmSignUp, normalizeEmail, requestSignUp } from "@defworker/core";
import { createOwnerAccountRepository, createPendingSignUpRepository, createUserRepository } from "@defworker/db";
import { z } from "zod";
import { scryptHasher } from "@/lib/auth/scrypt-hasher";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { signUpSchema, type SignUpFields } from "@/lib/auth/sign-up-schema";
import { randomSlugSuffix } from "@/lib/auth/slug-suffix";
import { getDb } from "@/lib/db";
import { sendWithResend } from "@/lib/email/resend";
import { signUpEmailMessage } from "@/lib/email/sign-up-emails";
import { getServerEnv } from "@/lib/env";

type FieldErrors = Partial<Record<keyof SignUpFields, string>>;

export type SignUpState =
  | { status: "idle" }
  | { status: "invalid"; values: { email: string; agencyName: string }; errors: FieldErrors }
  | { status: "send_failed"; values: { email: string; agencyName: string } }
  | { status: "sent"; email: string };

export async function signUpAction(_previous: SignUpState, formData: FormData): Promise<SignUpState> {
  const raw = { email: formData.get("email"), password: formData.get("password"), agencyName: formData.get("agencyName") };
  const values = { email: String(raw.email ?? ""), agencyName: String(raw.agencyName ?? "") };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: FieldErrors = {};
    for (const issue of parsed.error.issues) errors[issue.path[0] as keyof SignUpFields] ??= issue.message;
    return { status: "invalid", values, errors };
  }

  const db = getDb();
  const env = getServerEnv();
  const email = await requestSignUp(
    {
      users: createUserRepository(db),
      pending: createPendingSignUpRepository(db),
      hasher: scryptHasher,
      generateToken: generateSecretToken,
      hashToken: hashSecretToken,
    },
    parsed.data,
    new Date(),
  );

  try {
    await sendWithResend(env.RESEND_API_KEY, env.EMAIL_FROM, signUpEmailMessage(email, env.APP_URL));
  } catch (error) {
    console.error("Sign-up email was not sent", error);
    return { status: "send_failed", values };
  }
  return { status: "sent", email: normalizeEmail(parsed.data.email) };
}

export type ConfirmState = { status: "idle" } | { status: "confirmed"; agencySlug: string } | { status: "invalid" } | { status: "email_taken" };

const tokenSchema = z.string().min(1).max(200);

export async function confirmSignUpAction(_previous: ConfirmState, formData: FormData): Promise<ConfirmState> {
  const token = tokenSchema.safeParse(formData.get("token"));
  if (!token.success) return { status: "invalid" };

  const db = getDb();
  const result = await confirmSignUp(
    {
      accounts: createOwnerAccountRepository(db),
      pending: createPendingSignUpRepository(db),
      hashToken: hashSecretToken,
      slugSuffix: randomSlugSuffix,
    },
    token.data,
    new Date(),
  );
  if (result.ok) return { status: "confirmed", agencySlug: result.agencySlug };
  return { status: result.reason };
}
