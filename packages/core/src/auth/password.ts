import { normalizeEmail, type PasswordHasher, type UserRepository } from "./user";

export interface PasswordResetRepository {
  save(reset: { tokenHash: string; userId: string; expiresAt: Date }): Promise<void>;
  // Deletes every reset link of that user and returns the user, or null when the link is unknown, used or expired.
  consume(tokenHash: string, now: Date): Promise<{ userId: string } | null>;
}

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export type PasswordResetEmail = { to: string; token: string };

interface RequestDeps {
  users: Pick<UserRepository, "findByEmail">;
  resets: Pick<PasswordResetRepository, "save">;
  generateToken: () => string;
  hashToken: (token: string) => string;
}

// Unknown addresses get no email at all, so the form cannot be used to mail strangers.
// The caller shows the same answer either way.
export async function requestPasswordReset({ users, resets, generateToken, hashToken }: RequestDeps, email: string, now: Date): Promise<PasswordResetEmail | null> {
  const user = await users.findByEmail(normalizeEmail(email));
  if (!user) return null;

  const token = generateToken();
  await resets.save({ tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MS) });
  return { to: user.email, token };
}

interface ResetDeps {
  users: Pick<UserRepository, "replacePassword">;
  resets: Pick<PasswordResetRepository, "consume">;
  hasher: Pick<PasswordHasher, "hash">;
  hashToken: (token: string) => string;
}

export async function resetPassword({ users, resets, hasher, hashToken }: ResetDeps, token: string, password: string, now: Date): Promise<boolean> {
  // Hashed first, so a failure here does not use up the link.
  const passwordHash = await hasher.hash(password);
  const reset = await resets.consume(hashToken(token), now);
  if (!reset) return false;
  await users.replacePassword(reset.userId, passwordHash);
  return true;
}

export type ChangePasswordResult = { ok: true } | { ok: false; reason: "wrong_password" };

interface ChangeDeps {
  users: Pick<UserRepository, "findById" | "replacePassword">;
  hasher: PasswordHasher;
}

export async function changePassword({ users, hasher }: ChangeDeps, userId: string, current: string, next: string): Promise<ChangePasswordResult> {
  const user = await users.findById(userId);
  if (!user || !(await hasher.verify(current, user.passwordHash))) return { ok: false, reason: "wrong_password" };
  await users.replacePassword(user.id, await hasher.hash(next));
  return { ok: true };
}
