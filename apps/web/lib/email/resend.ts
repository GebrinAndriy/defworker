export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

const RESEND_URL = "https://api.resend.com/emails";

export async function sendWithResend(apiKey: string, from: string, message: EmailMessage, fetchImpl: typeof fetch = fetch): Promise<void> {
  const response = await fetchImpl(RESEND_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
  });
  if (!response.ok) throw new Error(`Resend refused the email with status ${response.status}`);
}
