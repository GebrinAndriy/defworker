import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/auth/current-account";
import { TryDemo } from "../try-demo";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in: DefWorker" };

export default async function SignInPage() {
  if (await getCurrentAccount()) redirect("/dashboard");

  return (
    <main>
      <h1>Sign in to DefWorker</h1>
      <SignInForm />
      <p>
        No account yet? <Link href="/sign-up">Create one</Link>
      </p>
      <TryDemo />
    </main>
  );
}
