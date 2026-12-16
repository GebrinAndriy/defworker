import { describe, expect, it } from "vitest";
import { scryptHasher } from "./scrypt-hasher";

describe("scryptHasher", () => {
  it("verifies the password it hashed", async () => {
    const hash = await scryptHasher.hash("correct horse battery");

    expect(hash).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(await scryptHasher.verify("correct horse battery", hash)).toBe(true);
    expect(await scryptHasher.verify("correct horse batterY", hash)).toBe(false);
  });

  it("salts every hash", async () => {
    const [first, second] = await Promise.all([scryptHasher.hash("same"), scryptHasher.hash("same")]);
    expect(first).not.toBe(second);
  });

  it("returns false without a stored hash", async () => {
    expect(await scryptHasher.verify("dummy password for unknown users", null)).toBe(false);
  });

  it.each(["md5$abc", "scrypt$x$8$1$c2FsdA==$a2V5", ""])("returns false for the malformed hash %j", async (hash) => {
    expect(await scryptHasher.verify("anything", hash)).toBe(false);
  });
});
