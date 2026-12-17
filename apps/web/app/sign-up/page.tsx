import type { Metadata } from "next";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Create your account: DefWorker" };

export default function SignUpPage() {
  return (
    <main>
      <h1>Create your DefWorker account</h1>
      <p>Free for your first 3 sites. We email you a link to finish.</p>
      <SignUpForm />
    </main>
  );
}
