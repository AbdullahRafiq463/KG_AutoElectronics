import { direct } from "@/lib/services/catalogue";
import { fingerprint } from "@/lib/security/rate-limit";
import "server-only";

import crypto from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  DatabaseError,
  ExternalServiceError,
  ValidationError,
  RateLimitError,
} from "@/lib/errors/app-error";
import {
  buildPrivateAttachmentPath,
  type ValidatedAttachment,
} from "@/lib/security/file-validation";
import type { EnquirySubmissionInput } from "@/lib/enquiries/schema";
import { sendEnquiryNotificationEmails } from "@/lib/email/resend";
import type { EmailNotificationStatus } from "@/lib/types/database";

const ENQUIRY_ATTACHMENTS_BUCKET = "enquiry-attachments";

export interface CreateEnquiryResult {
  enquiryId: string;
  referenceNumber: string;
  emailStatus: EmailNotificationStatus;
}

function generateEnquiryReference(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = crypto.randomBytes(6).toString("hex").toUpperCase();
  return `KGA-${datePart}-${randomPart}`;
}

export async function createEnquiry(
  input: EnquirySubmissionInput,
  attachments: ValidatedAttachment[],
): Promise<CreateEnquiryResult> {
  const supabase = createSupabaseAdminClient();

  // Resolve optional linked eBay service strictly from active/published database records.
  let resolvedServiceId: string | null = null;
  let resolvedServiceTitle: string | null = input.service_label || null;
  let resolvedEbayItemId: string | null = null;

  if (input.service_id) {
    const { data: serviceRow, error: serviceError } = await supabase
      .from("public_services")
      .select("id, title, ebay_item_id")
      .eq("id", input.service_id)

      .maybeSingle<{ id: string; title: string; ebay_item_id: string }>();

    if (serviceError) {
      throw new DatabaseError("Failed to look up selected repair service.");
    }

    if (!serviceRow || !direct())
      throw new ValidationError(
        "This listing is unavailable for direct enquiries.",
      );
    if (serviceRow) {
      resolvedServiceId = serviceRow.id;
      resolvedServiceTitle = serviceRow.title;
      resolvedEbayItemId = serviceRow.ebay_item_id;
    }
  }

  const referenceNumber = generateEnquiryReference();

  const { data: insertedEnquiry, error: insertError } = await supabase
    .from("enquiries")
    .insert({
      reference_number: referenceNumber,
      submission_key: fingerprint(
        JSON.stringify([
          input.email.toLowerCase(),
          input.fault_description.toLowerCase(),
          input.service_id,
          input.vehicle_model,
          Math.floor(Date.now() / 120000),
        ]),
      ),
      oem_part_number: input.oem_part_number || null,
      attachments_ready: attachments.length === 0,
      retry_after: new Date(Date.now() + 300000).toISOString(),
      service_id: resolvedServiceId,
      service_title_snapshot: resolvedServiceTitle,
      ebay_item_id: resolvedEbayItemId,
      customer_name: input.customer_name,
      email: input.email,
      phone: input.phone,
      vehicle_make: input.vehicle_make,
      vehicle_model: input.vehicle_model,
      vehicle_year: input.vehicle_year || null,
      vehicle_registration: input.vehicle_registration || null,
      fault_description: input.fault_description,
      preferred_contact_method: input.preferred_contact_method,
      preferred_date: input.preferred_date || null,
      preferred_time: input.preferred_time || null,
      enquiry_status: "new",
      email_notification_status: "pending",
      source_page: input.source_page || null,
    })
    .select("id, reference_number")
    .single<{ id: string; reference_number: string }>();

  if (insertError?.code === "23505")
    throw new RateLimitError(
      "A matching enquiry already exists. Please check your reference.",
    );
  if (insertError || !insertedEnquiry) {
    throw new DatabaseError(
      "Unable to save your repair enquiry. Please try again.",
    );
  }

  const uploadedPaths: string[] = [];

  try {
    for (const attachment of attachments) {
      const storagePath = buildPrivateAttachmentPath(
        insertedEnquiry.id,
        attachment.mimeType,
      );

      const { error: uploadError } = await supabase.storage
        .from(ENQUIRY_ATTACHMENTS_BUCKET)
        .upload(storagePath, attachment.buffer, {
          contentType: attachment.mimeType,
          upsert: false,
        });

      if (uploadError) {
        throw new ExternalServiceError(
          "Failed to store enquiry attachment securely.",
        );
      }

      uploadedPaths.push(storagePath);

      const { error: metaError } = await supabase
        .from("enquiry_attachments")
        .insert({
          enquiry_id: insertedEnquiry.id,
          storage_bucket: ENQUIRY_ATTACHMENTS_BUCKET,
          storage_path: storagePath,
          original_filename: attachment.originalFilename,
          mime_type: attachment.mimeType,
          file_size_bytes: attachment.sizeBytes,
        });

      if (metaError) {
        throw new DatabaseError(
          "Failed to record enquiry attachment metadata.",
        );
      }
    }
    if (attachments.length) {
      const ready = await supabase
        .from("enquiries")
        .update({ attachments_ready: true })
        .eq("id", insertedEnquiry.id);
      if (ready.error)
        throw new DatabaseError("Could not confirm attachments.");
    }
  } catch (err) {
    const storage = supabase.storage.from(ENQUIRY_ATTACHMENTS_BUCKET);
    if (!uploadedPaths.length || !(await storage.remove(uploadedPaths)).error) {
      await supabase
        .from("enquiries")
        .delete()
        .eq("id", insertedEnquiry.id)
        .eq("attachments_ready", false);
    }
    throw err;
  }
  const emailStatus = await notify(insertedEnquiry.id).catch(
    () => "pending" as const,
  );
  return { enquiryId: insertedEnquiry.id, referenceNumber, emailStatus };
}

export async function notify(id: string): Promise<EmailNotificationStatus> {
  const supabase = createSupabaseAdminClient();
  const { data: input, error } = await supabase
    .from("enquiries")
    .select("*,enquiry_attachments(original_filename)")
    .eq("id", id)
    .eq("attachments_ready", true)
    .single();
  if (error || !input) throw new DatabaseError("Enquiry unavailable.");
  if (input.email_notification_status === "sent") return "sent";
  const emailResult = await sendEnquiryNotificationEmails({
    referenceNumber: input.reference_number,
    oem: input.oem_part_number,
    customerName: input.customer_name,
    email: input.email,
    phone: input.phone,
    vehicleMake: input.vehicle_make,
    vehicleModel: input.vehicle_model,
    vehicleYear: input.vehicle_year || null,
    vehicleRegistration: input.vehicle_registration || null,
    serviceTitle: input.service_title_snapshot,
    ebayItemId: input.ebay_item_id,
    faultDescription: input.fault_description,
    preferredContactMethod: input.preferred_contact_method,
    preferredDate: input.preferred_date || null,
    preferredTime: input.preferred_time || null,
    attachmentFilenames: input.enquiry_attachments.map(
      (a: { original_filename: string }) => a.original_filename,
    ),
  });

  const attempts = input.notification_attempts + 1;
  const saved = await supabase
    .from("enquiries")
    .update({
      email_notification_status: emailResult.status,
      email_error: emailResult.error,
      notification_attempts: attempts,
      retry_after:
        emailResult.status === "sent" || attempts >= 5
          ? null
          : new Date(Date.now() + 60000 * 2 ** attempts).toISOString(),
    })
    .eq("id", id)
    .eq("notification_attempts", input.notification_attempts);
  if (saved.error) throw new DatabaseError("Notification status unavailable.");
  return emailResult.status;
}
