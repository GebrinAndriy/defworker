"use client";

import { useActionState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/sign-up-schema";
import { PasswordInput } from "../components/password-input";
import { changePasswordAction, type ChangePasswordState } from "./password-actions";

const initialState: ChangePasswordState = { status: "idle" };

export function PasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, initialState);
  const error = state.status === "error" ? state : null;

  return (
    <form className="password-form" action={formAction} key={state.status === "saved" ? state.count : 0} noValidate>
      <div className="field">
        <label htmlFor="current-password">Current password</label>
        <PasswordInput
          id="current-password"
          name="currentPassword"
          autoComplete="current-password"
          required
          maxLength={200}
          aria-invalid={error?.field === "currentPassword"}
          aria-describedby="current-password-hint"
        />
        <p className="field__hint" id="current-password-hint">
          {error?.field === "currentPassword" ? error.message : ""}
        </p>
      </div>
      <div className="field">
        <label htmlFor="new-password">New password</label>
        <PasswordInput
          id="new-password"
          name="newPassword"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={200}
          aria-invalid={error?.field === "newPassword"}
          aria-describedby="new-password-hint"
        />
        <p className="field__hint" id="new-password-hint">
          {error?.field === "newPassword" ? error.message : `At least ${MIN_PASSWORD_LENGTH} characters. Other devices get signed out.`}
        </p>
      </div>
      <div className="password-form__foot">
        <button className="btn btn--primary btn--small" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </button>
        <p className={error && !error.field ? "field__hint is-error" : "field__hint"} role="status">
          {error && !error.field ? error.message : state.status === "saved" ? "Password changed. Other devices were signed out." : ""}
        </p>
      </div>
    </form>
  );
}
