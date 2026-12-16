import { describe, expect, it } from "vitest";
import { generateSecretToken, hashSecretToken } from "./secret-token";

describe("secret tokens", () => {
  it("are random, url-safe and 256 bits long", () => {
    const token = generateSecretToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(token).not.toBe(generateSecretToken());
  });

  it("hash to the same sha-256 hex every time", () => {
    const token = generateSecretToken();

    expect(hashSecretToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSecretToken(token)).toBe(hashSecretToken(token));
  });
});
