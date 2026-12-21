import { normalizeEmail } from "../auth/user";

export const REPORT_EMAIL_CONFIRM_TTL_MS = 7 * 24 * 60 * 60_000;

export interface PendingReportEmail {
  clientId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface ConfirmedReportEmail {
  agencyName: string;
  clientName: string;
  email: string;
}

export interface ReportEmailRepository {
  findClient(agencyId: string, clientId: string): Promise<{ name: string; reportEmail: string | null } | null>;
  // A client has one pending address at most: a new one replaces the last.
  savePending(pending: PendingReportEmail): Promise<void>;
  // One transaction: the link is used up and its address becomes the client's report email.
  confirm(tokenHash: string, now: Date): Promise<ConfirmedReportEmail | null>;
  // Stops the weekly email and drops a pending address.
  turnOff(agencyId: string, clientId: string): Promise<boolean>;
}

export type ReportEmailRequest = { kind: "confirm"; to: string; token: string; clientName: string } | { kind: "unchanged" } | { kind: "not_found" };

interface RequestDeps {
  emails: Pick<ReportEmailRepository, "findClient" | "savePending">;
  generateToken: () => string;
  hashToken: (token: string) => string;
}

// The address gets reports only after its owner opens the emailed link, so an agency cannot sign up a stranger.
export async function requestReportEmail(
  { emails, generateToken, hashToken }: RequestDeps,
  input: { agencyId: string; clientId: string; email: string },
  now: Date,
): Promise<ReportEmailRequest> {
  const client = await emails.findClient(input.agencyId, input.clientId);
  if (!client) return { kind: "not_found" };
  const email = normalizeEmail(input.email);
  if (client.reportEmail === email) return { kind: "unchanged" };

  const token = generateToken();
  await emails.savePending({ clientId: input.clientId, email, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + REPORT_EMAIL_CONFIRM_TTL_MS) });
  return { kind: "confirm", to: email, token, clientName: client.name };
}

export async function confirmReportEmail(
  { emails, hashToken }: { emails: Pick<ReportEmailRepository, "confirm">; hashToken: (token: string) => string },
  token: string,
  now: Date,
): Promise<ConfirmedReportEmail | null> {
  return emails.confirm(hashToken(token), now);
}
