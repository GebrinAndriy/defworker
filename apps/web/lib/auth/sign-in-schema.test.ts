import { describe, expect, it } from "vitest";
import { signInSchema } from "./sign-in-schema";

describe("signInSchema", () => {
  it("accepts an email and a password", () => {
    expect(signInSchema.safeParse({ email: "owner@northlane.studio", password: "x" }).success).toBe(true);
  });

  it("asks for a password", () => {
    const result = signInSchema.safeParse({ email: "owner@northlane.studio", password: "" });

    expect(result.error?.issues[0]?.message).toBe("Enter your password");
  });

  it("refuses a value that is not a string", () => {
    expect(signInSchema.safeParse({ email: "owner@northlane.studio", password: null }).success).toBe(false);
  });
});
