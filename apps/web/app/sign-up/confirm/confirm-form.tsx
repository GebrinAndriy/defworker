"use client";

import Link from "next/link";
import { useActionState } from "react";
import { confirmSignUpAction, type ConfirmState } from "../actions";

const initialState: ConfirmState = { status: "idle" };

export function ConfirmForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(confirmSignUpAction, initialState);

  if (state.status === "confirmed") {
    return (
      <p role="status">
        Your account is ready. Your agency&apos;s address is <strong>{state.agencySlug}</strong>. <Link href="/sign-in">Sign in</Link>
      </p>
    );
  }
  if (state.status === "invalid") {
    return (
      <p role="alert">
        This link has expired or was already used. <Link href="/sign-up">Sign up again</Link>
      </p>
    );
  }
  if (state.status === "email_taken") {
    return (
      <p role="alert">
        This email already has an account. <Link href="/sign-in">Sign in</Link>
      </p>
    );
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="token" value={token} />
      <button type="submit" disabled={pending}>
        {pending ? "Creating your account…" : "Create my account"}
      </button>
    </form>
  );
}
