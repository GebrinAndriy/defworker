import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "../components/public-shell";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Create your account: DefWorker" };

export default function SignUpPage() {
  return (
    <PublicShell>
      <main id="main" className="auth">
        <div className="auth__card">
          <h1>Create your account</h1>
          <p>Free for your first 3 sites. We email you a link to finish.</p>
          <SignUpForm />
          <div className="auth__alt">
            <p>
              Already have an account? <Link href="/sign-in">Sign in</Link>
            </p>
          </div>
        </div>
      </main>
    </PublicShell>
  );
}
