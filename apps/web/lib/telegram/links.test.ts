import { describe, expect, it } from "vitest";
import { generateSecretToken } from "../auth/secret-token";
import { telegramLinks } from "./links";

describe("telegramLinks", () => {
  it("opens the bot with the token for a private chat or a group", () => {
    expect(telegramLinks("DefWorkerAlertsBot", "abc_123-XYZ")).toEqual({
      privateChat: "https://t.me/DefWorkerAlertsBot?start=abc_123-XYZ",
      group: "https://t.me/DefWorkerAlertsBot?startgroup=abc_123-XYZ",
    });
  });

  it("uses tokens that fit Telegram's start payload", () => {
    expect(generateSecretToken()).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
  });
});
