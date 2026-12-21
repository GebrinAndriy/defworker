import { PASSWORD_RESET_TTL_MS, type EmailMessage, type PasswordResetEmail } from "@defworker/core";

const MINUTES = PASSWORD_RESET_TTL_MS / 60_000;

export function passwordResetEmailMessage(email: PasswordResetEmail, appUrl: string): EmailMessage {
  return {
    to: email.to,
    subject: "Reset your DefWorker password",
    text: [
      "Open this link to choose a new password for your DefWorker account:",
      `${appUrl}/reset-password?token=${encodeURIComponent(email.token)}`,
      `The link works once and expires in ${MINUTES} minutes. Setting a new password signs you out on every device.`,
      "If you did not ask for this, you can ignore this email and your password stays the same.",
    ].join("\n\n"),
  };
}
