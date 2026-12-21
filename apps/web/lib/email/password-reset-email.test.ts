import { describe, expect, it } from "vitest";
import { passwordResetEmailMessage } from "./password-reset-email";

describe("passwordResetEmailMessage", () => {
  it("links to the reset page with the token and says when it expires", () => {
    const message = passwordResetEmailMessage({ to: "owner@northlane.studio", token: "abc_-123" }, "https://defworker.app");

    expect(message.to).toBe("owner@northlane.studio");
    expect(message.subject).toBe("Reset your DefWorker password");
    expect(message.text).toContain("https://defworker.app/reset-password?token=abc_-123");
    expect(message.text).toContain("expires in 60 minutes");
  });
});
