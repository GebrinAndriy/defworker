import { normalizeEmail, type PasswordHasher, type UserRepository } from "./user";

interface SignInDeps {
  users: Pick<UserRepository, "findByEmail">;
  hasher: Pick<PasswordHasher, "verify">;
}

export async function signIn({ users, hasher }: SignInDeps, email: string, password: string): Promise<{ userId: string } | null> {
  const user = await users.findByEmail(normalizeEmail(email));
  // Verify even without a user: unknown emails and wrong passwords take the same time.
  const valid = await hasher.verify(password, user?.passwordHash ?? null);
  return user && valid ? { userId: user.id } : null;
}
