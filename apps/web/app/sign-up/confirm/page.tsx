import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "../../components/public-shell";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm your account: DefWorker", referrer: "no-referrer" };

export default async function ConfirmSignUpPage({ searchParams }: PageProps<"/sign-up/confirm">) {
  const { token } = await searchParams;

  return (
    <PublicShell>
      <main id="main" className="auth">
        <div className="auth__card">
          <h1>Finish creating your account</h1>
          {typeof token === "string" && token ? (
            // A button, not an automatic confirm: mail scanners open links, and must not use up the token.
            <ConfirmForm token={token} />
          ) : (
            <p className="alert" role="alert">
              This link is missing its code. Open the link from the email again, or <Link href="/sign-up">sign up again</Link>.
            </p>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
