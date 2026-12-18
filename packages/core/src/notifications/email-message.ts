export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  // Replies go here instead of to the sending address, which nobody reads.
  replyTo?: string;
}
