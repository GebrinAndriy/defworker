import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "../components/public-shell";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Reset your password: DefWorker" };

export default function ForgotPasswordPage() {
  return (
    <PublicShell>
      <main id="main" className="auth">
        <div className="auth__card">
          <h1>Reset your password</h1>
          <ForgotPasswordForm />
          <div className="auth__alt">
            <p>
              Remembered it? <Link href="/sign-in">Sign in</Link>
            </p>
          </div>
        </div>
      </main>
    </PublicShell>
  );
}
