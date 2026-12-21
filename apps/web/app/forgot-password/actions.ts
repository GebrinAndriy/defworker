"use server";

import { RATE_LIMITS, normalizeEmail, requestPasswordReset } from "@defworker/core";
import { createPasswordResetRepository, createUserRepository } from "@defworker/db";
import { sendWithResend } from "@defworker/email";
import { clientIp, rateLimitMessage } from "@/lib/auth/rate-limit";
import { forgotPasswordSchema } from "@/lib/auth/password-schemas";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { getDb } from "@/lib/db";
import { passwordResetEmailMessage } from "@/lib/email/password-reset-email";
import { getServerEnv } from "@/lib/env";

export type ForgotPasswordState = { status: "idle" } | { status: "invalid"; email: string; message: string } | { status: "sent"; email: string };

export async function requestPasswordResetAction(_previous: ForgotPasswordState, formData: FormData): Promise<ForgotPasswordState> {
  const email = String(formData.get("email") ?? "");
  const parsed = forgotPasswordSchema.safeParse({ email });
  if (!parsed.success) return { status: "invalid", email, message: parsed.error.issues[0]?.message ?? "Enter a valid email address" };

  const normalized = normalizeEmail(parsed.data.email);
  const limited = await rateLimitMessage([
    { scope: "password-reset-ip", value: await clientIp(), rule: RATE_LIMITS.passwordResetPerIp },
    { scope: "password-reset-email", value: normalized, rule: RATE_LIMITS.passwordResetPerEmail },
  ]);
  if (limited) return { status: "invalid", email, message: limited };

  const db = getDb();
  const env = getServerEnv();
  const reset = await requestPasswordReset(
    { users: createUserRepository(db), resets: createPasswordResetRepository(db), generateToken: generateSecretToken, hashToken: hashSecretToken },
    normalized,
    new Date(),
  );
  if (reset) {
    try {
      await sendWithResend(env.RESEND_API_KEY, env.EMAIL_FROM, passwordResetEmailMessage(reset, env.APP_URL));
    } catch (error) {
      // Logged, not shown: an error only for registered addresses would tell a stranger which ones exist.
      console.error("Password reset email was not sent", error);
    }
  }
  return { status: "sent", email: normalized };
}
