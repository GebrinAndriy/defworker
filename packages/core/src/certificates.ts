import type { CertificateAlertKind } from "./notifications/notification-repository";

export const CERTIFICATE_WARNING_DAYS = 14;
export const CERTIFICATE_RECHECK_HOURS = 20;
const DAY_MS = 24 * 60 * 60_000;

export type CertificateState = "unknown" | "ok" | "soon" | "expired";

export interface CertificateStatus {
  state: CertificateState;
  daysLeft: number | null;
}

// Plain http sites have no certificate, and a check that could not read one leaves the date null.
export function certificateStatus(expiresAt: Date | null, now: Date): CertificateStatus {
  if (!expiresAt) return { state: "unknown", daysLeft: null };
  const daysLeft = Math.floor((expiresAt.getTime() - now.getTime()) / DAY_MS);
  if (expiresAt.getTime() <= now.getTime()) return { state: "expired", daysLeft: 0 };
  return { state: daysLeft <= CERTIFICATE_WARNING_DAYS ? "soon" : "ok", daysLeft };
}

// One alert when the certificate enters the warning window and one when it expires: the outbox keeps one row per expiry date.
export function certificateAlert(expiresAt: Date | null, now: Date): CertificateAlertKind | null {
  const { state } = certificateStatus(expiresAt, now);
  if (state === "soon") return "certificate_expiring";
  if (state === "expired") return "certificate_expired";
  return null;
}

export interface CertificateTarget {
  siteId: string;
  url: string;
}

export interface CertificateRepository {
  // https sites never checked or checked before `checkedBefore`, oldest first.
  dueForCheck(checkedBefore: Date, limit: number): Promise<CertificateTarget[]>;
  // Saves the date and, when `alert` is set, queues it for the agency unless it was queued for this date before.
  save(siteId: string, expiresAt: Date | null, checkedAt: Date, alert: CertificateAlertKind | null): Promise<void>;
}

export type ReadCertificate = (url: string) => Promise<Date | null>;

interface RunDeps {
  certificates: CertificateRepository;
  read: ReadCertificate;
  now: () => Date;
}

export async function runCertificateChecks({ certificates, read, now }: RunDeps, { limit, concurrency }: { limit: number; concurrency: number }): Promise<number> {
  const started = now();
  const due = await certificates.dueForCheck(new Date(started.getTime() - CERTIFICATE_RECHECK_HOURS * 60 * 60_000), limit);
  let next = 0;
  async function worker() {
    while (next < due.length) {
      const target = due[next++]!;
      // One unreadable site must not stop the rest: it is saved as unknown and tried again tomorrow.
      const expiresAt = await read(target.url).catch(() => null);
      const checkedAt = now();
      await certificates.save(target.siteId, expiresAt, checkedAt, certificateAlert(expiresAt, checkedAt));
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, due.length) }, worker));
  return due.length;
}
