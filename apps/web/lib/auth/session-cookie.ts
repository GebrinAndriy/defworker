import "server-only";
import { cookies } from "next/headers";

const SECURE = process.env.NODE_ENV === "production";
// The __Host- prefix makes the browser refuse the cookie unless it is Secure, host-only and on path /.
const SESSION_COOKIE = SECURE ? "__Host-session" : "session";
const OPTIONS = { httpOnly: true, secure: SECURE, sameSite: "lax", path: "/" } as const;

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, { ...OPTIONS, expires: expiresAt });
}

export async function readSessionCookie(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", { ...OPTIONS, maxAge: 0 });
}
