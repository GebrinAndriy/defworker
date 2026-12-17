import { describe, expect, it } from "vitest";
import { signUpEmailMessage } from "./sign-up-emails";

describe("signUpEmailMessage", () => {
  it("links to the confirmation page with the token", () => {
    const message = signUpEmailMessage({ kind: "confirm", to: "owner@northlane.studio", token: "abc_-123" }, "https://defworker.app");

    expect(message.to).toBe("owner@northlane.studio");
    expect(message.subject).toBe("Confirm your DefWorker account");
    expect(message.text).toContain("https://defworker.app/sign-up/confirm?token=abc_-123");
    expect(message.text).toContain("expires in 24 hours");
  });

  it("tells an existing owner to sign in instead", () => {
    const message = signUpEmailMessage({ kind: "already_registered", to: "owner@northlane.studio" }, "https://defworker.app");

    expect(message.subject).toBe("You already have a DefWorker account");
    expect(message.text).toContain("https://defworker.app/sign-in");
    expect(message.text).not.toContain("token=");
  });
});
