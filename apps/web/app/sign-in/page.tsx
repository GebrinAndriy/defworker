import { isSignedInToOwnAgency } from "@defworker/core";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/auth/current-account";
import { PublicShell } from "../components/public-shell";
import { TryDemo } from "../try-demo";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in: DefWorker" };

export default async function SignInPage() {
  if (isSignedInToOwnAgency(await getCurrentAccount())) redirect("/dashboard");

  return (
    <PublicShell>
      <main id="main" className="auth">
        <div className="auth__card">
          <h1>Sign in</h1>
          <SignInForm />
          <div className="auth__alt">
            <p>
              No account yet? <Link href="/sign-up">Create one</Link>, or look around a sample agency first.
            </p>
            <TryDemo className="btn btn--ghost" />
          </div>
        </div>
      </main>
    </PublicShell>
  );
}
