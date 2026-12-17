import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm your account: DefWorker", referrer: "no-referrer" };

export default async function ConfirmSignUpPage({ searchParams }: PageProps<"/sign-up/confirm">) {
  const { token } = await searchParams;

  return (
    <main>
      <h1>Finish creating your account</h1>
      {typeof token === "string" && token ? (
        // A button, not an automatic confirm: mail scanners open links, and must not use up the token.
        <ConfirmForm token={token} />
      ) : (
        <p role="alert">
          This link is missing its code. Open the link from the email again, or <Link href="/sign-up">sign up again</Link>.
        </p>
      )}
    </main>
  );
}
