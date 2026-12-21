"use server";

import { RATE_LIMITS, changePassword, startSession } from "@defworker/core";
import { createSessionRepository, createUserRepository } from "@defworker/db";
import { requireAccount } from "@/lib/auth/current-account";
import { DEMO_READ_ONLY } from "@/lib/auth/demo";
import { changePasswordSchema } from "@/lib/auth/password-schemas";
import { rateLimitMessage } from "@/lib/auth/rate-limit";
import { scryptHasher } from "@/lib/auth/scrypt-hasher";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { setSessionCookie } from "@/lib/auth/session-cookie";
import { getDb } from "@/lib/db";

type Field = "currentPassword" | "newPassword";

// `saved` counts up, so the form can clear itself after each change.
export type ChangePasswordState = { status: "idle" } | { status: "saved"; count: number } | { status: "error"; field: Field | null; message: string };

export async function changePasswordAction(previous: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
  const account = await requireAccount();
  if (account.agency.isDemo) return { status: "error", field: null, message: DEMO_READ_ONLY };
  const parsed = changePasswordSchema.safeParse({ currentPassword: formData.get("currentPassword"), newPassword: formData.get("newPassword") });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { status: "error", field: (issue?.path[0] as Field | undefined) ?? null, message: issue?.message ?? "Check the form" };
  }

  // The current password is a password check like sign-in, so it gets a limit too.
  const limited = await rateLimitMessage([{ scope: "password-change-user", value: account.userId, rule: RATE_LIMITS.passwordChangePerUser }]);
  if (limited) return { status: "error", field: null, message: limited };

  const db = getDb();
  const result = await changePassword({ users: createUserRepository(db), hasher: scryptHasher }, account.userId, parsed.data.currentPassword, parsed.data.newPassword);
  if (!result.ok) return { status: "error", field: "currentPassword", message: "The current password is wrong" };

  // Changing the password ended every session, this one included, so this device gets a fresh one.
  const { token, expiresAt } = await startSession({ sessions: createSessionRepository(db), generateToken: generateSecretToken, hashToken: hashSecretToken }, account.userId, new Date());
  await setSessionCookie(token, expiresAt);
  return { status: "saved", count: previous.status === "saved" ? previous.count + 1 : 1 };
}
