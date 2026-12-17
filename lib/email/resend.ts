import "server-only";

import { Resend } from "resend";
import { getEmailEnvConfig } from "@/lib/config/server-env";
import { ConfigurationError } from "@/lib/errors/app-error";
import {
  buildBusinessEnquiryNotificationEmail,
  buildCustomerAcknowledgementEmail,
  type EnquiryEmailPayload,
} from "@/lib/email/templates";
import type { EmailNotificationStatus } from "@/lib/types/database";

export interface EmailDispatchResult {
  status: EmailNotificationStatus;
  error: string | null;
}

/**
 * Dispatches business notification + customer acknowledgement emails via Resend.
 * Never throws on email delivery failure so that persisted database enquiries
 * are preserved and failures are logged safely in `enquiries.email_error`.
 */
export async function sendEnquiryNotificationEmails(
  payload: EnquiryEmailPayload
): Promise<EmailDispatchResult> {
  let config;
  try {
    config = getEmailEnvConfig();
  } catch (err) {
    const message =
      err instanceof ConfigurationError
        ? "Resend email settings are not configured."
        : "Email configuration unavailable.";
    return { status: "skipped", error: message };
  }

  const resend = new Resend(config.resendApiKey);
  const businessEmail = buildBusinessEnquiryNotificationEmail(payload);

  try {
    const { error: businessError } = await resend.emails.send({
      from: config.fromEmail,
      to: [config.notificationEmail],
      replyTo: payload.email,
      subject: businessEmail.subject,
      html: businessEmail.html,
      text: businessEmail.text,
    });

    if (businessError) {
      return {
        status: "failed",
        error: businessError.message?.slice(0, 300) || "Resend delivery failed.",
      };
    }

    // Best-effort customer acknowledgement email; business notification already succeeded.
    const ackEmail = buildCustomerAcknowledgementEmail(payload);
    await resend.emails.send({
      from: config.fromEmail,
      to: [payload.email],
      replyTo: config.notificationEmail,
      subject: ackEmail.subject,
      html: ackEmail.html,
      text: ackEmail.text,
    });

    return { status: "sent", error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message.slice(0, 300) : "Unexpected email dispatch error.";
    return { status: "failed", error: message };
  }
}
