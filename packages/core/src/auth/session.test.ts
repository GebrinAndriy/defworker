import { describe, expect, it } from "vitest";
import { SESSION_TTL_MS, sessionExpiry, startSession, validateSession, type Session, type SessionRepository } from "./session";

function fakeSessions(initial: Record<string, Session>) {
  const rows = new Map(Object.entries(initial));
  const sessions: SessionRepository = {
    create: async (hash, session) => void rows.set(hash, session),
    find: async (hash) => rows.get(hash) ?? null,
    delete: async (hash) => void rows.delete(hash),
    deleteExpired: async () => 0,
  };
  return { sessions, rows };
}

const now = new Date("2026-12-17T12:00:00Z");

describe("sessionExpiry", () => {
  it("lasts thirty days", () => {
    expect(sessionExpiry(now).getTime() - now.getTime()).toBe(SESSION_TTL_MS);
    expect(sessionExpiry(now).toISOString()).toBe("2027-01-16T12:00:00.000Z");
  });
});

describe("validateSession", () => {
  it("returns a session that has not expired", async () => {
    const session = { userId: "u1", expiresAt: sessionExpiry(now) };
    const { sessions } = fakeSessions({ abc: session });

    expect(await validateSession(sessions, "abc", now)).toEqual(session);
  });

  it("returns null for an unknown token", async () => {
    expect(await validateSession(fakeSessions({}).sessions, "abc", now)).toBeNull();
  });

  it("deletes a session at the moment it expires", async () => {
    const { sessions, rows } = fakeSessions({ abc: { userId: "u1", expiresAt: now } });

    expect(await validateSession(sessions, "abc", now)).toBeNull();
    expect(rows.has("abc")).toBe(false);
  });
});

describe("startSession", () => {
  it("gives the token to the browser and stores only its hash", async () => {
    const { sessions, rows } = fakeSessions({});

    const started = await startSession({ sessions, generateToken: () => "token", hashToken: (token) => `hash-of-${token}` }, "u1", now);

    expect(started).toEqual({ token: "token", expiresAt: sessionExpiry(now) });
    expect([...rows]).toEqual([["hash-of-token", { userId: "u1", expiresAt: sessionExpiry(now) }]]);
  });
});
