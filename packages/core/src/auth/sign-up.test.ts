import { describe, expect, it } from "vitest";
import { AgencySlugTakenError } from "../agency";
import { SIGN_UP_TTL_MS, confirmSignUp, requestSignUp, type OwnerAccountRepository, type PendingSignUp } from "./sign-up";
import { EmailTakenError } from "./user";

const now = new Date("2026-12-17T12:00:00Z");
const hashToken = (token: string) => `hash:${token}`;

function fakePending() {
  const rows = new Map<string, PendingSignUp & { expiresAt: Date }>();
  return {
    rows,
    save: async ({ tokenHash, ...signUp }: PendingSignUp & { tokenHash: string; expiresAt: Date }) => void rows.set(tokenHash, signUp),
    async consume(tokenHash: string, at: Date) {
      const row = rows.get(tokenHash);
      rows.delete(tokenHash);
      if (!row || row.expiresAt.getTime() <= at.getTime()) return null;
      return { email: row.email, passwordHash: row.passwordHash, agencyName: row.agencyName };
    },
  };
}

function fakeAccounts(taken: { emails?: string[]; slugs?: string[] } = {}) {
  const created: { email: string; slug: string }[] = [];
  const emails = new Set(taken.emails);
  const slugs = new Set(taken.slugs);
  const accounts: OwnerAccountRepository = {
    async createOwner({ email, agency }) {
      if (emails.has(email)) throw new EmailTakenError();
      if (slugs.has(agency.slug)) throw new AgencySlugTakenError(agency.slug);
      emails.add(email);
      slugs.add(agency.slug);
      created.push({ email, slug: agency.slug });
      return { userId: `user-${created.length}` };
    },
  };
  return { accounts, created };
}

function requestDeps(registered: string[] = []) {
  const pending = fakePending();
  const deps = {
    users: { findByEmail: async (email: string) => (registered.includes(email) ? { id: "u1", email, passwordHash: "x" } : null) },
    pending,
    hasher: { hash: async (password: string) => `hashed:${password}` },
    generateToken: () => "token-1",
    hashToken,
  };
  return { deps, pending };
}

const input = { email: " Owner@Northlane.Studio ", password: "correct horse", agencyName: " Northlane Studio " };

describe("requestSignUp", () => {
  it("keeps the sign-up for a day and emails a confirmation link", async () => {
    const { deps, pending } = requestDeps();

    expect(await requestSignUp(deps, input, now)).toEqual({ kind: "confirm", to: "owner@northlane.studio", token: "token-1" });
    expect(pending.rows.get("hash:token-1")).toEqual({
      email: "owner@northlane.studio",
      passwordHash: "hashed:correct horse",
      agencyName: "Northlane Studio",
      expiresAt: new Date(now.getTime() + SIGN_UP_TTL_MS),
    });
  });

  it("tells an existing owner by email instead of on the page", async () => {
    const { deps, pending } = requestDeps(["owner@northlane.studio"]);

    expect(await requestSignUp(deps, input, now)).toEqual({ kind: "already_registered", to: "owner@northlane.studio" });
    expect(pending.rows.size).toBe(0);
  });
});

describe("confirmSignUp", () => {
  async function pendingWith(agencyName = "Northlane Studio") {
    const { deps, pending } = requestDeps();
    await requestSignUp(deps, { ...input, agencyName }, now);
    return pending;
  }

  it("creates the owner account from a fresh link", async () => {
    const pending = await pendingWith();
    const { accounts, created } = fakeAccounts();

    const result = await confirmSignUp({ accounts, pending, hashToken, slugSuffix: () => "x7k2" }, "token-1", now);

    expect(result).toEqual({ ok: true, userId: "user-1", agencySlug: "northlane-studio" });
    expect(created).toEqual([{ email: "owner@northlane.studio", slug: "northlane-studio" }]);
  });

  it("works once per link", async () => {
    const pending = await pendingWith();
    const deps = { ...fakeAccounts(), pending, hashToken, slugSuffix: () => "x7k2" };

    await confirmSignUp(deps, "token-1", now);

    expect(await confirmSignUp(deps, "token-1", now)).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses an expired link", async () => {
    const pending = await pendingWith();
    const expired = new Date(now.getTime() + SIGN_UP_TTL_MS);

    const result = await confirmSignUp({ ...fakeAccounts(), pending, hashToken, slugSuffix: () => "x7k2" }, "token-1", expired);

    expect(result).toEqual({ ok: false, reason: "invalid" });
  });

  it("adds a random ending when the slug was taken meanwhile", async () => {
    const pending = await pendingWith();
    const { accounts } = fakeAccounts({ slugs: ["northlane-studio"] });

    const result = await confirmSignUp({ accounts, pending, hashToken, slugSuffix: () => "x7k2" }, "token-1", now);

    expect(result).toMatchObject({ ok: true, agencySlug: "northlane-studio-x7k2" });
  });

  it("reports an email registered while the link was unread", async () => {
    const pending = await pendingWith();
    const { accounts } = fakeAccounts({ emails: ["owner@northlane.studio"] });

    const result = await confirmSignUp({ accounts, pending, hashToken, slugSuffix: () => "x7k2" }, "token-1", now);

    expect(result).toEqual({ ok: false, reason: "email_taken" });
  });
});
