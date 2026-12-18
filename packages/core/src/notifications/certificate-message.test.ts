import { describe, expect, it } from "vitest";
import { certificateEmail, certificateTelegramText } from "./certificate-message";
import type { CertificateNotification } from "./notification-repository";

const now = new Date("2026-12-18T06:00:00Z");
const alert = (kind: CertificateNotification["kind"], certExpiresAt: Date): CertificateNotification => ({
  id: "n1",
  kind,
  channel: "email",
  recipient: "owner@northlane.studio",
  siteName: "Main shop",
  siteUrl: "https://shop.northlane.studio/",
  certExpiresAt,
});

describe("certificate messages", () => {
  it("says how many days are left before the certificate expires", () => {
    const expiring = alert("certificate_expiring", new Date("2026-12-30T12:00:00Z"));

    expect(certificateEmail(expiring, now)).toMatchObject({ to: "owner@northlane.studio", subject: "Certificate expires in 12 days: Main shop" });
    expect(certificateEmail(expiring, now).text).toContain("expires on 2026-12-30, in 12 days");
    expect(certificateTelegramText(expiring, now)).toBe("🔒 Main shop: certificate expires in 12 days\nhttps://shop.northlane.studio/\nValid until 2026-12-30.");
  });

  it("says today on the last day and 1 day the day before", () => {
    expect(certificateEmail(alert("certificate_expiring", new Date("2026-12-18T20:00:00Z")), now).subject).toBe("Certificate expires today: Main shop");
    expect(certificateEmail(alert("certificate_expiring", new Date("2026-12-19T20:00:00Z")), now).subject).toBe("Certificate expires in 1 day: Main shop");
  });

  it("says when an expired certificate stopped being valid", () => {
    const expired = alert("certificate_expired", new Date("2026-12-17T00:00:00Z"));

    expect(certificateEmail(expired, now).subject).toBe("Certificate expired: Main shop");
    expect(certificateEmail(expired, now).text).toContain("expired on 2026-12-17");
    expect(certificateTelegramText(expired, now)).toContain("certificate expired");
  });
});
