import "server-only";
import type {
  EmailMessage,
  EmailProviderAdapter,
  EmailSendResult,
} from "./types";

const RESEND_API_URL = "https://api.resend.com/emails";
const EMAIL_SEND_TIMEOUT_MS = 5000;
const DEFAULT_FROM_ADDRESS = "ArgusSiteSentinel <onboarding@resend.dev>";

export class ResendEmailAdapter implements EmailProviderAdapter {
  readonly name = "resend" as const;

  constructor(
    private readonly apiKey: string,
    private readonly fromAddress = DEFAULT_FROM_ADDRESS,
  ) {}

  async send(message: EmailMessage): Promise<EmailSendResult> {
    try {
      const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          ...(message.html ? { html: message.html } : {}),
        }),
        signal: AbortSignal.timeout(EMAIL_SEND_TIMEOUT_MS),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        return {
          sent: false,
          provider: this.name,
          error: `Resend HTTP ${response.status}${errorText ? `: ${errorText.slice(0, 200)}` : ""}`,
        };
      }

      const payload = (await response.json().catch(() => null)) as {
        id?: string;
      } | null;

      return {
        sent: true,
        provider: this.name,
        messageId: payload?.id,
      };
    } catch (error) {
      return {
        sent: false,
        provider: this.name,
        error:
          error instanceof Error ? error.message : "Failed to call Resend API",
      };
    }
  }
}
