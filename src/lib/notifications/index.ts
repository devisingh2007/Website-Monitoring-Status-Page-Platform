import "server-only";
import { getServerEnv } from "@/lib/env";
import { NoopEmailAdapter } from "./noop-adapter";
import { ResendEmailAdapter } from "./resend-adapter";
import type {
  EmailMessage,
  EmailProviderAdapter,
  EmailSendResult,
} from "./types";

export function getEmailProvider(): EmailProviderAdapter {
  const env = getServerEnv();
  if (env.RESEND_API_KEY) {
    return new ResendEmailAdapter(
      env.RESEND_API_KEY,
      env.EMAIL_FROM || undefined,
    );
  }

  return new NoopEmailAdapter();
}

export async function sendEmail(
  message: EmailMessage,
): Promise<EmailSendResult> {
  try {
    const provider = getEmailProvider();
    const result = await provider.send(message);
    if (!result.sent && result.error) {
      console.error("[notifications] Email delivery failed", {
        provider: result.provider,
        subject: message.subject,
        error: result.error,
      });
    }
    return result;
  } catch (error) {
    const messageText =
      error instanceof Error ? error.message : "Unknown notification error";
    console.error("[notifications] Unexpected email error", {
      subject: message.subject,
      error: messageText,
    });
    return {
      sent: false,
      provider: "noop",
      error: messageText,
    };
  }
}

export interface IncidentAlertEmailInput {
  to: string;
  event: "down" | "recovery";
  workspaceName: string;
  monitorName: string;
  incidentTitle: string;
  details: string;
}

export async function sendIncidentAlertEmail(
  input: IncidentAlertEmailInput,
): Promise<EmailSendResult> {
  const isDown = input.event === "down";
  const prefix = isDown ? "[DOWN]" : "[RECOVERED]";
  const subject = `${prefix} ${input.monitorName} — ${input.workspaceName}`;

  const text = isDown
    ? `${input.workspaceName} Alert\n\nMonitor "${input.monitorName}" is DOWN.\nIncident: ${input.incidentTitle}\nDetails: ${input.details}`
    : `${input.workspaceName} Recovery Notice\n\nMonitor "${input.monitorName}" has RECOVERED and is operational again.\nIncident: ${input.incidentTitle}`;

  return sendEmail({
    to: input.to,
    subject,
    text,
  });
}

export async function sendPasswordResetEmail(
  to: string,
  resetUrl: string,
): Promise<EmailSendResult> {
  const subject = "Reset your ArgusSiteSentinel password";
  const text = [
    "We received a request to reset your ArgusSiteSentinel password.",
    "",
    `Use this single-use link within 30 minutes to set a new password: ${resetUrl}`,
    "",
    "If you did not request a password reset, you can safely ignore this message.",
  ].join("\n");

  return sendEmail({
    to,
    subject,
    text,
  });
}
