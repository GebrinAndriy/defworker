import { SIGN_UP_TTL_MS, type SignUpEmail } from "@defworker/core";
import type { EmailMessage } from "./resend";

const HOURS = SIGN_UP_TTL_MS / (60 * 60 * 1000);

export function signUpEmailMessage(email: SignUpEmail, appUrl: string): EmailMessage {
  if (email.kind === "already_registered") {
    return {
      to: email.to,
      subject: "You already have a DefWorker account",
      text: [
        "Someone tried to sign up for DefWorker with this email address.",
        "You already have an account, so nothing was changed.",
        `Sign in here: ${appUrl}/sign-in`,
        "If this was not you, you can ignore this email.",
      ].join("\n\n"),
    };
  }

  const link = `${appUrl}/sign-up/confirm?token=${encodeURIComponent(email.token)}`;
  return {
    to: email.to,
    subject: "Confirm your DefWorker account",
    text: [
      "Open this link to finish creating your DefWorker account:",
      link,
      `The link works once and expires in ${HOURS} hours.`,
      "If you did not sign up, you can ignore this email and no account will be made.",
    ].join("\n\n"),
  };
}
