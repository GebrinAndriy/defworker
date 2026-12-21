"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordResetAction, type ForgotPasswordState } from "./actions";

const initialState: ForgotPasswordState = { status: "idle" };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  if (state.status === "sent") {
    return (
      <p className="notice" role="status">
        If <strong>{state.email}</strong> has a DefWorker account, a link to reset the password is on its way. It works for one hour. <Link href="/sign-in">Back to sign in</Link>
      </p>
    );
  }

  const invalid = state.status === "invalid";
  return (
    <form className="auth__form" action={formAction} noValidate>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          spellCheck={false}
          autoComplete="email"
          required
          maxLength={254}
          defaultValue={invalid ? state.email : undefined}
          aria-invalid={invalid}
          aria-describedby="email-hint"
        />
        <p className="field__hint" id="email-hint" role={invalid ? "alert" : undefined}>
          {invalid ? state.message : "We email a link to the address of your account."}
        </p>
      </div>
      <button className="btn btn--primary" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send the reset link"}
      </button>
    </form>
  );
}
