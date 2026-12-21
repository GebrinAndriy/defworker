import type { Metadata } from "next";
import { PublicShell } from "../../components/public-shell";
import { ConfirmReportForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm weekly reports: DefWorker", referrer: "no-referrer", robots: { index: false } };

export default async function ConfirmReportPage({ searchParams }: PageProps<"/reports/confirm">) {
  const { token } = await searchParams;

  return (
    <PublicShell>
      <main id="main" className="auth">
        <div className="auth__card">
          <h1>Weekly website reports</h1>
          {typeof token === "string" && token ? (
            <>
              <p>Confirm that you want a short weekly email about the uptime of your websites. Nothing is sent to you until you do.</p>
              {/* A button, not an automatic confirm: mail scanners open links, and must not subscribe anyone. */}
              <ConfirmReportForm token={token} />
            </>
          ) : (
            <p className="alert" role="alert">
              This link is missing its code. Open the link from the email again.
            </p>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
