import { describe, expect, it } from "vitest";
import { type Account, isSignedInToOwnAgency } from "./account";

const account = (isDemo: boolean): Account => ({
  userId: "user-1",
  email: "owner@northlane.studio",
  role: "owner",
  agency: { id: "agency-1", name: "Northlane Studio", slug: "northlane", isDemo },
});

describe("isSignedInToOwnAgency", () => {
  it("is true for an account in its own agency", () => {
    expect(isSignedInToOwnAgency(account(false))).toBe(true);
  });

  it("is false for a demo session, so sign-in stays open", () => {
    expect(isSignedInToOwnAgency(account(true))).toBe(false);
  });

  it("is false without a session", () => {
    expect(isSignedInToOwnAgency(null)).toBe(false);
  });
});
