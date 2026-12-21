"use client";

import Link from "next/link";
import { useActionState } from "react";
import { PasswordInput } from "../components/password-input";
import { signInAction, type SignInState } from "./actions";

const initialState: SignInState = { status: "idle" };

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signInAction, initialState);
  const failed = state.status === "failed";

  return (
    <form className="auth__form" action={formAction} noValidate>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" spellCheck={false} autoComplete="email" required maxLength={254} defaultValue={failed ? state.email : undefined} />
      </div>
      <div className="field">
        <span className="field__row">
          <label htmlFor="password">Password</label>
          <Link href="/forgot-password">Forgot password?</Link>
        </span>
        <PasswordInput id="password" name="password" autoComplete="current-password" required maxLength={200} />
      </div>

      {failed ? (
        <p className="alert" role="alert">
          {state.message}
        </p>
      ) : null}

      <button className="btn btn--primary" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
