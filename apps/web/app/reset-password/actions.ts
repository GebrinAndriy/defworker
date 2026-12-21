"use server";

import { resetPassword } from "@defworker/core";
import { createPasswordResetRepository, createUserRepository } from "@defworker/db";
import { resetPasswordSchema } from "@/lib/auth/password-schemas";
import { scryptHasher } from "@/lib/auth/scrypt-hasher";
import { hashSecretToken } from "@/lib/auth/secret-token";
import { getDb } from "@/lib/db";

export type ResetPasswordState = { status: "idle" } | { status: "invalid"; message: string } | { status: "expired" } | { status: "done" };

export async function resetPasswordAction(_previous: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({ token: formData.get("token"), password: formData.get("password") });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return issue?.path[0] === "token" ? { status: "expired" } : { status: "invalid", message: issue?.message ?? "Check the password" };
  }

  const db = getDb();
  const changed = await resetPassword(
    { users: createUserRepository(db), resets: createPasswordResetRepository(db), hasher: scryptHasher, hashToken: hashSecretToken },
    parsed.data.token,
    parsed.data.password,
    new Date(),
  );
  return changed ? { status: "done" } : { status: "expired" };
}
