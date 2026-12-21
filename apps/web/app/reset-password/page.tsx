import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "../components/public-shell";
import { ResetPasswordForm } from "./reset-password-form";

// no-referrer: the token in the address must not leak to another site through a link on the page.
export const metadata: Metadata = { title: "Choose a new password: DefWorker", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  return (
    <PublicShell>
      <main id="main" className="auth">
        <div className="auth__card">
          <h1>Choose a new password</h1>
          {typeof token === "string" && token ? (
            <ResetPasswordForm token={token} />
          ) : (
            <p className="alert" role="alert">
              This link is missing its code. Open the link from the email again, or <Link href="/forgot-password">ask for a new one</Link>.
            </p>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
