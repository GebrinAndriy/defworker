import { describe, expect, it } from "vitest";
import { changePasswordSchema, forgotPasswordSchema, resetPasswordSchema } from "./password-schemas";

const message = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message;

describe("password schemas", () => {
  it("asks for a real email to send a reset link to", () => {
    expect(forgotPasswordSchema.safeParse({ email: "owner@northlane.studio" }).success).toBe(true);
    expect(message(forgotPasswordSchema.safeParse({ email: "owner" }))).toBe("Enter a valid email address");
  });

  it("holds a new password to the sign-up rules", () => {
    expect(resetPasswordSchema.safeParse({ token: "abc", password: "correct horse" }).success).toBe(true);
    expect(message(resetPasswordSchema.safeParse({ token: "abc", password: "short" }))).toBe("Use at least 10 characters");
    expect(resetPasswordSchema.safeParse({ token: "", password: "correct horse" }).success).toBe(false);
  });

  it("needs the current password to change it", () => {
    expect(message(changePasswordSchema.safeParse({ currentPassword: "", newPassword: "correct horse" }))).toBe("Enter your current password");
    expect(message(changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "short" }))).toBe("Use at least 10 characters");
  });
});
