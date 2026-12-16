import { AgencySlugTakenError } from "../agency";
import { toAgencySlug, withSlugSuffix } from "../agency-slug";
import { EmailTakenError, normalizeEmail, type PasswordHasher, type UserRepository } from "./user";

export interface PendingSignUp {
  email: string;
  passwordHash: string;
  agencyName: string;
}

export interface PendingSignUpRepository {
  save(signUp: PendingSignUp & { tokenHash: string; expiresAt: Date }): Promise<void>;
  // Deletes the sign-up and returns it, or null when the link is unknown, used or expired.
  consume(tokenHash: string, now: Date): Promise<PendingSignUp | null>;
  deleteExpired(now: Date): Promise<number>;
}

export interface OwnerAccountRepository {
  // One transaction: the user, the agency and the owner membership exist together or not at all.
  createOwner(owner: { email: string; passwordHash: string; agency: { name: string; slug: string } }): Promise<{ userId: string }>;
}

export const SIGN_UP_TTL_MS = 24 * 60 * 60 * 1000;

interface TokenDeps {
  generateToken: () => string;
  hashToken: (token: string) => string;
}

export type SignUpEmail = { kind: "confirm"; to: string; token: string } | { kind: "already_registered"; to: string };

interface RequestDeps extends TokenDeps {
  users: Pick<UserRepository, "findByEmail">;
  pending: Pick<PendingSignUpRepository, "save">;
  hasher: Pick<PasswordHasher, "hash">;
}

// No account exists until the emailed link is opened, so nobody can sign up with an address they cannot read.
// The caller shows the same answer either way; only the email that goes out differs.
export async function requestSignUp(
  { users, pending, hasher, generateToken, hashToken }: RequestDeps,
  input: { email: string; password: string; agencyName: string },
  now: Date,
): Promise<SignUpEmail> {
  const email = normalizeEmail(input.email);
  // Hashed before the lookup, so a registered email does not answer faster.
  const passwordHash = await hasher.hash(input.password);
  if (await users.findByEmail(email)) return { kind: "already_registered", to: email };

  const token = generateToken();
  await pending.save({
    email,
    passwordHash,
    agencyName: input.agencyName.trim(),
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + SIGN_UP_TTL_MS),
  });
  return { kind: "confirm", to: email, token };
}

export type ConfirmSignUpResult = { ok: true; userId: string; agencySlug: string } | { ok: false; reason: "invalid" | "email_taken" };

interface ConfirmDeps extends Pick<TokenDeps, "hashToken"> {
  accounts: OwnerAccountRepository;
  pending: Pick<PendingSignUpRepository, "consume">;
  slugSuffix: () => string;
}

export async function confirmSignUp(
  { accounts, pending, hashToken, slugSuffix }: ConfirmDeps,
  token: string,
  now: Date,
): Promise<ConfirmSignUpResult> {
  const signUp = await pending.consume(hashToken(token), now);
  if (!signUp) return { ok: false, reason: "invalid" };

  const { email, passwordHash, agencyName: name } = signUp;
  const slug = toAgencySlug(name);
  // A second try with a random ending covers another agency taking the slug while the email was unread.
  for (const candidate of [slug, withSlugSuffix(slug, slugSuffix())]) {
    try {
      const { userId } = await accounts.createOwner({ email, passwordHash, agency: { name, slug: candidate } });
      return { ok: true, userId, agencySlug: candidate };
    } catch (error) {
      if (error instanceof EmailTakenError) return { ok: false, reason: "email_taken" };
      if (!(error instanceof AgencySlugTakenError)) throw error;
    }
  }
  throw new AgencySlugTakenError(slug);
}
