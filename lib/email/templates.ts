import "server-only";

import { SITE_CONFIG } from "@/lib/config/site";
import type { PreferredContactMethod } from "@/lib/types/database";

function escapeHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface EnquiryEmailPayload {
  oem?: string | null;
  referenceNumber: string;
  customerName: string;
  email: string;
  phone: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: string | null;
  vehicleRegistration: string | null;
  serviceTitle: string | null;
  ebayItemId: string | null;
  faultDescription: string;
  preferredContactMethod: PreferredContactMethod;
  preferredDate: string | null;
  preferredTime: string | null;
  attachmentsReady: boolean;
  attachmentFilenames: string[];
}

export function buildBusinessEnquiryNotificationEmail(
  payload: EnquiryEmailPayload,
): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `[${payload.referenceNumber}] New Repair Enquiry`;

  const whatsappReplyText = encodeURIComponent(
    `Hello, regarding your KG Auto Electronics enquiry ${payload.referenceNumber} for your ${payload.vehicleMake} ${payload.vehicleModel}:`,
  );
  const whatsappReplyUrl = `https://wa.me/${payload.phone.replace(/\D/g, "").replace(/^0/, "44")}?text=${whatsappReplyText}`;

  const rows: Array<[string, string]> = [
    ["Reference", payload.referenceNumber],
    ["Part number", payload.oem || "Not supplied"],
    ["Customer", payload.customerName],
    ["Email", payload.email],
    ["Phone", payload.phone],
    ["Preferred Contact", payload.preferredContactMethod.toUpperCase()],
    [
      "Vehicle",
      [payload.vehicleMake, payload.vehicleModel, payload.vehicleYear]
        .filter(Boolean)
        .join(" "),
    ],
    ["Registration", payload.vehicleRegistration || "Not provided"],
    [
      "Selected Service",
      payload.serviceTitle || "General Diagnostics / Repair",
    ],
    ["eBay Item ID", payload.ebayItemId || "N/A"],
    [
      "Preferred Slot",
      [payload.preferredDate, payload.preferredTime]
        .filter(Boolean)
        .join(" • ") || "Not specified",
    ],
    [
      "Attachments",
      !payload.attachmentsReady
        ? "Incomplete upload. Ask the customer for the files."
        : payload.attachmentFilenames.length > 0
          ? `${payload.attachmentFilenames.length} file(s): ${payload.attachmentFilenames.join(", ")}`
          : "None",
    ],
  ];

  const tableRowsHtml = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #262626;color:#9ca3af;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;width:170px;vertical-align:top;">
            ${escapeHtml(label)}
          </td>
          <td style="padding:10px 14px;border-bottom:1px solid #262626;color:#ffffff;font-size:14px;vertical-align:top;">
            ${escapeHtml(value)}
          </td>
        </tr>
      `,
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#090909;color:#ffffff;font-family:Inter,Segoe UI,Arial,sans-serif;">
    <div style="max-width:640px;margin:0 auto;background-color:#141414;border:1px solid #262626;border-radius:16px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:1px solid #262626;background:linear-gradient(135deg,#1e1e1e 0%,#141414 100%);">
        <div style="color:#FF2D2D;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;margin-bottom:6px;">
          KG Auto Electronics — New Customer Enquiry
        </div>
        <h1 style="margin:0;font-size:22px;font-weight:800;color:#ffffff;">
          Reference ${escapeHtml(payload.referenceNumber)}
        </h1>
      </div>

      <div style="padding:24px 28px;">
        <table style="width:100%;border-collapse:collapse;background-color:#090909;border:1px solid #262626;border-radius:12px;overflow:hidden;">
          ${tableRowsHtml}
        </table>

        <div style="margin-top:20px;padding:16px 18px;background-color:#090909;border:1px solid #262626;border-left:3px solid #FF2D2D;border-radius:8px;">
          <div style="color:#9ca3af;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px;">
            Fault Description &amp; Symptoms
          </div>
          <div style="color:#e5e7eb;font-size:14px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(payload.faultDescription)}</div>
        </div>

        <div style="margin-top:24px;">
          <a href="${escapeHtml(whatsappReplyUrl)}" style="display:inline-block;padding:12px 20px;background-color:#FF2D2D;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;border-radius:10px;">
            Open WhatsApp Draft
          </a>
        </div>
      </div>

      <div style="padding:16px 28px;border-top:1px solid #262626;color:#737373;font-size:12px;">
        Attachments are stored privately in Supabase Storage and accessible via the internal operations dashboard.
      </div>
    </div>
  </body>
</html>`.trim();

  const text = [
    `KG Auto Electronics - New Repair Enquiry (${payload.referenceNumber})`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    "Fault Description:",
    payload.faultDescription,
  ].join("\n");

  return { subject, html, text };
}

export function buildCustomerAcknowledgementEmail(
  payload: EnquiryEmailPayload,
): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `Enquiry Received (${payload.referenceNumber}) — KG Auto Electronics`;
  const whatsappCustomerUrl = `${SITE_CONFIG.whatsappUrl}?text=${encodeURIComponent(
    `Hi KG Auto Electronics, following up on my repair enquiry ${payload.referenceNumber} (${payload.vehicleMake} ${payload.vehicleModel}).`,
  )}`;

  const html = `
<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#090909;color:#ffffff;font-family:Inter,Segoe UI,Arial,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background-color:#141414;border:1px solid #262626;border-radius:16px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:1px solid #262626;">
        <div style="color:#FF2D2D;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;margin-bottom:6px;">
          KG Auto Electronics Ltd
        </div>
        <h1 style="margin:0;font-size:22px;font-weight:800;color:#ffffff;">
          We Have Received Your Repair Enquiry
        </h1>
      </div>

      <div style="padding:24px 28px;color:#d4d4d8;font-size:14px;line-height:1.6;">
        <p style="margin-top:0;">Hi ${escapeHtml(payload.customerName)},</p>
        <p>
          Thank you for contacting KG Auto Electronics. Your enquiry has been logged with reference
          <strong style="color:#ffffff;">${escapeHtml(payload.referenceNumber)}</strong>.
          Our technical team will review your vehicle and fault details and contact you via
          <strong style="color:#ffffff;">${escapeHtml(payload.preferredContactMethod)}</strong>.
        </p>

        <div style="margin:20px 0;padding:16px;background-color:#090909;border:1px solid #262626;border-radius:10px;">
          <div style="font-size:12px;color:#9ca3af;text-transform:uppercase;font-weight:700;margin-bottom:6px;">
            Enquiry Summary
          </div>
          <div><strong style="color:#ffffff;">Vehicle:</strong> ${escapeHtml([payload.vehicleMake, payload.vehicleModel, payload.vehicleYear].filter(Boolean).join(" "))}</div>
          <div><strong style="color:#ffffff;">Service:</strong> ${escapeHtml(payload.serviceTitle || "General Diagnostics / Repair")}</div>
        </div>

        <p>
          Need to send extra photos or follow up urgently? Message us on WhatsApp and quote your reference number:
        </p>
        <p>
          <a href="${escapeHtml(whatsappCustomerUrl)}" style="display:inline-block;padding:12px 20px;background-color:#FF2D2D;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;border-radius:10px;">
            WhatsApp KG Auto Electronics
          </a>
        </p>
      </div>

      <div style="padding:16px 28px;border-top:1px solid #262626;color:#9ca3af;font-size:12px;line-height:1.5;">
        KG Auto Electronics Ltd • ${escapeHtml(SITE_CONFIG.address.street)}, ${escapeHtml(SITE_CONFIG.address.locality)}, ${escapeHtml(SITE_CONFIG.address.postalCode)}<br />
        Phone / WhatsApp: +44 7305 330916 • Email: ${escapeHtml(SITE_CONFIG.email)}
      </div>
    </div>
  </body>
</html>`.trim();

  const text = [
    `Hi ${payload.customerName},`,
    "",
    `Thank you for contacting KG Auto Electronics. Your repair enquiry has been logged with reference ${payload.referenceNumber}.`,
    `Vehicle: ${[payload.vehicleMake, payload.vehicleModel, payload.vehicleYear].filter(Boolean).join(" ")}`,
    `Service: ${payload.serviceTitle || "General Diagnostics / Repair"}`,
    "",
    `Our team will review your request and contact you via ${payload.preferredContactMethod}.`,
    `WhatsApp: ${whatsappCustomerUrl}`,
  ].join("\n");

  return { subject, html, text };
}
