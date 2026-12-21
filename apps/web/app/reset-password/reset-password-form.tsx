"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/sign-up-schema";
import { PasswordInput } from "../components/password-input";
import { resetPasswordAction, type ResetPasswordState } from "./actions";

const initialState: ResetPasswordState = { status: "idle" };

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialState);

  if (state.status === "done") {
    return (
      <p className="notice" role="status">
        Your password is changed and every device was signed out. <Link href="/sign-in">Sign in</Link>
      </p>
    );
  }
  if (state.status === "expired") {
    return (
      <p className="alert" role="alert">
        This link has expired or was already used. <Link href="/forgot-password">Ask for a new one</Link>
      </p>
    );
  }

  const invalid = state.status === "invalid";
  return (
    <form className="auth__form" action={formAction} noValidate>
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label htmlFor="password">New password</label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={200}
          aria-invalid={invalid}
          aria-describedby="password-hint"
        />
        <p className="field__hint" id="password-hint" role={invalid ? "alert" : undefined}>
          {invalid ? state.message : `At least ${MIN_PASSWORD_LENGTH} characters.`}
        </p>
      </div>
      <button className="btn btn--primary" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Set the new password"}
      </button>
    </form>
  );
}
