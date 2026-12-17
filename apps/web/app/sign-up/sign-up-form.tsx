"use client";

import { useActionState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/sign-up-schema";
import { signUpAction, type SignUpState } from "./actions";

const initialState: SignUpState = { status: "idle" };

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);

  if (state.status === "sent") {
    return (
      <p role="status">
        Check {state.email}. We sent a link that finishes creating your account. It works once and expires in 24 hours.
      </p>
    );
  }

  const values = state.status === "idle" ? undefined : state.values;
  const errors = state.status === "invalid" ? state.errors : {};

  return (
    <form action={formAction} noValidate>
      <label htmlFor="agencyName">Agency name</label>
      <input id="agencyName" name="agencyName" autoComplete="organization" required maxLength={80} defaultValue={values?.agencyName} aria-invalid={Boolean(errors.agencyName)} aria-describedby="agencyName-error" />
      <p id="agencyName-error">{errors.agencyName}</p>

      <label htmlFor="email">Work email</label>
      <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={values?.email} aria-invalid={Boolean(errors.email)} aria-describedby="email-error" />
      <p id="email-error">{errors.email}</p>

      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} maxLength={200} aria-invalid={Boolean(errors.password)} aria-describedby="password-error" />
      <p id="password-error">{errors.password ?? `At least ${MIN_PASSWORD_LENGTH} characters.`}</p>

      {state.status === "send_failed" ? <p role="alert">We could not send the email. Please try again in a minute.</p> : null}

      <button type="submit" disabled={pending}>
        {pending ? "Sending the link…" : "Create account"}
      </button>
    </form>
  );
}
