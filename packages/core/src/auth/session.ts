export interface Session {
  userId: string;
  expiresAt: Date;
}

export interface SessionRepository {
  create(tokenHash: string, session: Session): Promise<void>;
  find(tokenHash: string): Promise<Session | null>;
  delete(tokenHash: string): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
}

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function sessionExpiry(now: Date): Date {
  return new Date(now.getTime() + SESSION_TTL_MS);
}

export async function validateSession(sessions: SessionRepository, tokenHash: string, now: Date): Promise<Session | null> {
  const session = await sessions.find(tokenHash);
  if (!session) return null;
  if (session.expiresAt.getTime() <= now.getTime()) {
    await sessions.delete(tokenHash);
    return null;
  }
  return session;
}

interface StartSessionDeps {
  sessions: Pick<SessionRepository, "create">;
  generateToken: () => string;
  hashToken: (token: string) => string;
}

// Only the hash is stored, so a leaked sessions table cannot be used to sign in.
export async function startSession({ sessions, generateToken, hashToken }: StartSessionDeps, userId: string, now: Date): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const expiresAt = sessionExpiry(now);
  await sessions.create(hashToken(token), { userId, expiresAt });
  return { token, expiresAt };
}
