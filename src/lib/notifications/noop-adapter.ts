import "server-only";
import type {
  EmailMessage,
  EmailProviderAdapter,
  EmailSendResult,
} from "./types";

function redactRecipient(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "[redacted]";
  return `${local.slice(0, 2)}***@${domain}`;
}

export class NoopEmailAdapter implements EmailProviderAdapter {
  readonly name = "noop" as const;

  async send(message: EmailMessage): Promise<EmailSendResult> {
    console.info(
      "[notifications:noop] Email dispatch skipped (no provider configured)",
      {
        to: redactRecipient(message.to),
        subject: message.subject,
      },
    );

    return {
      sent: false,
      provider: this.name,
    };
  }
}
