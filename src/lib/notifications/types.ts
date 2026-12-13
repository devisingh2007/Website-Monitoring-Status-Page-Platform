export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "noop";
  messageId?: string;
  error?: string;
}

export interface EmailProviderAdapter {
  readonly name: "resend" | "noop";
  send(message: EmailMessage): Promise<EmailSendResult>;
}
