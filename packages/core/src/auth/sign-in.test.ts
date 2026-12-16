import { describe, expect, it } from "vitest";
import { signIn } from "./sign-in";
import type { PasswordHasher, UserCredentials } from "./user";

function setup(stored: UserCredentials[]) {
  const verified: (string | null)[] = [];
  const hasher: Pick<PasswordHasher, "verify"> = {
    async verify(password, hash) {
      verified.push(hash);
      return hash === `hashed:${password}`;
    },
  };
  const users = { findByEmail: async (email: string) => stored.find((user) => user.email === email) ?? null };
  return { deps: { users, hasher }, verified };
}

const owner = { id: "u1", email: "owner@northlane.studio", passwordHash: "hashed:correct horse" };

describe("signIn", () => {
  it("signs in with the right password", async () => {
    const { deps } = setup([owner]);
    expect(await signIn(deps, "owner@northlane.studio", "correct horse")).toEqual({ userId: "u1" });
  });

  it("ignores case and spaces around the email", async () => {
    const { deps } = setup([owner]);
    expect(await signIn(deps, "  Owner@Northlane.Studio ", "correct horse")).toEqual({ userId: "u1" });
  });

  it("refuses a wrong password", async () => {
    const { deps } = setup([owner]);
    expect(await signIn(deps, "owner@northlane.studio", "wrong")).toBeNull();
  });

  it("still runs the hasher for an unknown email", async () => {
    const { deps, verified } = setup([owner]);

    expect(await signIn(deps, "nobody@example.com", "correct horse")).toBeNull();
    expect(verified).toEqual([null]);
  });
});
