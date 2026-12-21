import { describe, expect, it } from "vitest";
import { PASSWORD_RESET_TTL_MS, changePassword, requestPasswordReset, resetPassword } from "./password";
import type { UserCredentials } from "./user";

const now = new Date("2026-12-21T12:00:00Z");
const hashToken = (token: string) => `hash:${token}`;
const owner: UserCredentials = { id: "u1", email: "owner@northlane.studio", passwordHash: "hashed:old password" };

function fakeUsers(stored: UserCredentials[] = [owner]) {
  const replaced: { userId: string; passwordHash: string }[] = [];
  return {
    replaced,
    findByEmail: async (email: string) => stored.find((user) => user.email === email) ?? null,
    findById: async (id: string) => stored.find((user) => user.id === id) ?? null,
    replacePassword: async (userId: string, passwordHash: string) => void replaced.push({ userId, passwordHash }),
  };
}

function fakeResets() {
  const rows = new Map<string, { userId: string; expiresAt: Date }>();
  return {
    rows,
    save: async ({ tokenHash, ...reset }: { tokenHash: string; userId: string; expiresAt: Date }) => void rows.set(tokenHash, reset),
    async consume(tokenHash: string, at: Date) {
      const row = rows.get(tokenHash);
      if (!row) return null;
      for (const [key, other] of rows) if (other.userId === row.userId) rows.delete(key);
      return row.expiresAt.getTime() > at.getTime() ? { userId: row.userId } : null;
    },
  };
}

const hasher = {
  hash: async (password: string) => `hashed:${password}`,
  verify: async (password: string, hash: string | null) => hash === `hashed:${password}`,
};

describe("requestPasswordReset", () => {
  it("stores a hashed link that expires in an hour", async () => {
    const resets = fakeResets();
    const email = await requestPasswordReset({ users: fakeUsers(), resets, generateToken: () => "token-1", hashToken }, " Owner@Northlane.Studio ", now);

    expect(email).toEqual({ to: "owner@northlane.studio", token: "token-1" });
    expect(resets.rows.get("hash:token-1")).toEqual({ userId: "u1", expiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MS) });
  });

  it("sends nothing for an unknown email", async () => {
    const resets = fakeResets();
    const email = await requestPasswordReset({ users: fakeUsers(), resets, generateToken: () => "token-1", hashToken }, "nobody@example.com", now);

    expect(email).toBeNull();
    expect(resets.rows.size).toBe(0);
  });
});

describe("resetPassword", () => {
  async function withLink(expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS)) {
    const users = fakeUsers();
    const resets = fakeResets();
    await resets.save({ tokenHash: "hash:token-1", userId: "u1", expiresAt });
    return { users, resets, deps: { users, resets, hasher, hashToken } };
  }

  it("sets the new password once", async () => {
    const { users, deps } = await withLink();

    expect(await resetPassword(deps, "token-1", "new password", now)).toBe(true);
    expect(await resetPassword(deps, "token-1", "another one", now)).toBe(false);
    expect(users.replaced).toEqual([{ userId: "u1", passwordHash: "hashed:new password" }]);
  });

  it("refuses an expired link", async () => {
    const { users, deps } = await withLink(now);

    expect(await resetPassword(deps, "token-1", "new password", now)).toBe(false);
    expect(users.replaced).toEqual([]);
  });

  it("ends the user's other links too", async () => {
    const { resets, deps } = await withLink();
    await resets.save({ tokenHash: "hash:token-2", userId: "u1", expiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MS) });

    await resetPassword(deps, "token-1", "new password", now);

    expect(await resetPassword(deps, "token-2", "another one", now)).toBe(false);
  });
});

describe("changePassword", () => {
  it("changes the password when the current one is right", async () => {
    const users = fakeUsers();

    expect(await changePassword({ users, hasher }, "u1", "old password", "new password")).toEqual({ ok: true });
    expect(users.replaced).toEqual([{ userId: "u1", passwordHash: "hashed:new password" }]);
  });

  it("refuses a wrong current password", async () => {
    const users = fakeUsers();

    expect(await changePassword({ users, hasher }, "u1", "guess", "new password")).toEqual({ ok: false, reason: "wrong_password" });
    expect(users.replaced).toEqual([]);
  });
});
