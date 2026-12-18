import type { EmailMessage } from "@defworker/core";

const RESEND_URL = "https://api.resend.com/emails";

export async function sendWithResend(apiKey: string, from: string, message: EmailMessage, fetchImpl: typeof fetch = fetch): Promise<void> {
  const response = await fetchImpl(RESEND_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, ...(message.replyTo ? { reply_to: message.replyTo } : {}) }),
  });
  if (!response.ok) throw new Error(`Resend refused the email with status ${response.status}`);
}
