import { describe, expect, it } from "vitest";
import { signUpSchema } from "./sign-up-schema";

const valid = { email: "owner@northlane.studio", password: "correct horse", agencyName: "  Northlane Studio " };

describe("signUpSchema", () => {
  it("accepts a valid form and trims the agency name", () => {
    expect(signUpSchema.parse(valid)).toEqual({ ...valid, agencyName: "Northlane Studio" });
  });

  it.each([
    ["email", { email: "not-an-email" }, "Enter a valid email address"],
    ["password", { password: "short" }, "Use at least 10 characters"],
    ["password", { password: "x".repeat(201) }, "Use at most 200 characters"],
    ["agencyName", { agencyName: "   " }, "Enter your agency's name"],
  ])("explains a bad %s", (field, change, message) => {
    const result = signUpSchema.safeParse({ ...valid, ...change });

    expect(result.success).toBe(false);
    expect(result.error?.issues.find((issue) => issue.path[0] === field)?.message).toBe(message);
  });
});
