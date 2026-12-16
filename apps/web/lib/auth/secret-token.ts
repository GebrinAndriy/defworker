import { createHash, randomBytes } from "node:crypto";

export function generateSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

// The database keeps only this hash, so a leaked table cannot be replayed as cookies.
export function hashSecretToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
