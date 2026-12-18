import { describe, expect, it, vi } from "vitest";
import { certificateStatus, runCertificateChecks, type CertificateRepository } from "./certificates";

const now = new Date("2026-12-18T12:00:00Z");
const inDays = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60_000);

describe("certificateStatus", () => {
  it.each([
    [null, { state: "unknown", daysLeft: null }],
    [inDays(64.5), { state: "ok", daysLeft: 64 }],
    [inDays(15), { state: "ok", daysLeft: 15 }],
    [inDays(14), { state: "soon", daysLeft: 14 }],
    [inDays(0.5), { state: "soon", daysLeft: 0 }],
    [inDays(-1), { state: "expired", daysLeft: 0 }],
  ])("reads %s as %j", (expiresAt, status) => {
    expect(certificateStatus(expiresAt, now)).toEqual(status);
  });
});

describe("runCertificateChecks", () => {
  function repo(urls: string[]) {
    const saved: [string, Date | null][] = [];
    const certificates: CertificateRepository = {
      dueForCheck: vi.fn(async () => urls.map((url, i) => ({ siteId: `s${i}`, url }))),
      save: vi.fn(async (siteId, expiresAt) => {
        saved.push([siteId, expiresAt]);
      }),
    };
    return { certificates, saved };
  }

  it("asks only for sites not checked in the last 20 hours", async () => {
    const { certificates } = repo([]);

    await runCertificateChecks({ certificates, read: vi.fn(), now: () => now }, { limit: 50, concurrency: 5 });

    expect(certificates.dueForCheck).toHaveBeenCalledWith(new Date("2026-12-17T16:00:00Z"), 50);
  });

  it("saves every site, and a failed read as unknown", async () => {
    const { certificates, saved } = repo(["https://a.example/", "https://b.example/", "https://c.example/"]);
    const read = vi.fn(async (url: string) => {
      if (url.includes("b.")) throw new Error("timeout");
      return inDays(30);
    });

    expect(await runCertificateChecks({ certificates, read, now: () => now }, { limit: 50, concurrency: 2 })).toBe(3);
    expect(saved.sort()).toEqual([
      ["s0", inDays(30)],
      ["s1", null],
      ["s2", inDays(30)],
    ]);
  });
});
