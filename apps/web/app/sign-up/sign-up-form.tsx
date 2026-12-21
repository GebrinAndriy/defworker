"use client";

import { useActionState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/sign-up-schema";
import { PasswordInput } from "../components/password-input";
import { signUpAction, type SignUpState } from "./actions";

const initialState: SignUpState = { status: "idle" };

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);

  if (state.status === "sent") {
    return (
      <p className="notice" role="status">
        Check {state.email}. We sent a link that finishes creating your account. It works once and expires in 24 hours.
      </p>
    );
  }

  const values = state.status === "idle" ? undefined : state.values;
  const errors = state.status === "invalid" ? state.errors : {};

  return (
    <form className="auth__form" action={formAction} noValidate>
      <div className="field">
        <label htmlFor="agencyName">Agency name</label>
        <input id="agencyName" name="agencyName" autoComplete="organization" required maxLength={80} defaultValue={values?.agencyName} aria-invalid={Boolean(errors.agencyName)} aria-describedby="agencyName-error" />
        <p className="field__hint" id="agencyName-error">{errors.agencyName}</p>
      </div>

      <div className="field">
        <label htmlFor="email">Work email</label>
        <input id="email" name="email" type="email" spellCheck={false} autoComplete="email" required maxLength={254} defaultValue={values?.email} aria-invalid={Boolean(errors.email)} aria-describedby="email-error" />
        <p className="field__hint" id="email-error">{errors.email}</p>
      </div>

      <div className="field">
        <label htmlFor="password">Password</label>
        <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} maxLength={200} aria-invalid={Boolean(errors.password)} aria-describedby="password-error" />
        <p className="field__hint" id="password-error">{errors.password ?? `At least ${MIN_PASSWORD_LENGTH} characters.`}</p>
      </div>

      {state.status === "send_failed" ? (
        <p className="alert" role="alert">
          We could not send the email. Please try again in a minute.
        </p>
      ) : null}
      {state.status === "limited" ? (
        <p className="alert" role="alert">
          {state.message}
        </p>
      ) : null}

      <button className="btn btn--primary" type="submit" disabled={pending}>
        {pending ? "Sending the link…" : "Create account"}
      </button>
    </form>
  );
}
