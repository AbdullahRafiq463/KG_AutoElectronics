import "server-only";

import crypto from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { DatabaseError, ExternalServiceError } from "@/lib/errors/app-error";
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
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KGA-${datePart}-${randomPart}`;
}

export async function createEnquiry(
  input: EnquirySubmissionInput,
  attachments: ValidatedAttachment[]
): Promise<CreateEnquiryResult> {
  const supabase = createSupabaseAdminClient();

  // Resolve optional linked eBay service strictly from active/published database records.
  let resolvedServiceId: string | null = null;
  let resolvedServiceTitle: string | null = input.service_label || null;
  let resolvedEbayItemId: string | null = null;

  if (input.service_id) {
    const { data: serviceRow, error: serviceError } = await supabase
      .from("services")
      .select("id, title, ebay_item_id")
      .eq("id", input.service_id)
      .eq("is_active", true)
      .eq("is_published", true)
      .maybeSingle<{ id: string; title: string; ebay_item_id: string }>();

    if (serviceError) {
      throw new DatabaseError("Failed to look up selected repair service.");
    }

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

  if (insertError || !insertedEnquiry) {
    throw new DatabaseError("Unable to save your repair enquiry. Please try again.");
  }

  const uploadedPaths: string[] = [];

  try {
    for (const attachment of attachments) {
      const storagePath = buildPrivateAttachmentPath(insertedEnquiry.id, attachment.mimeType);

      const { error: uploadError } = await supabase.storage
        .from(ENQUIRY_ATTACHMENTS_BUCKET)
        .upload(storagePath, attachment.buffer, {
          contentType: attachment.mimeType,
          upsert: false,
        });

      if (uploadError) {
        throw new ExternalServiceError("Failed to store enquiry attachment securely.");
      }

      uploadedPaths.push(storagePath);

      const { error: metaError } = await supabase.from("enquiry_attachments").insert({
        enquiry_id: insertedEnquiry.id,
        storage_bucket: ENQUIRY_ATTACHMENTS_BUCKET,
        storage_path: storagePath,
        original_filename: attachment.originalFilename,
        mime_type: attachment.mimeType,
        file_size_bytes: attachment.sizeBytes,
      });

      if (metaError) {
        throw new DatabaseError("Failed to record enquiry attachment metadata.");
      }
    }
  } catch (err) {
    // Clean up partially uploaded attachments and the unsent enquiry row before failing
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(ENQUIRY_ATTACHMENTS_BUCKET).remove(uploadedPaths);
    }
    await supabase.from("enquiries").delete().eq("id", insertedEnquiry.id);
    throw err;
  }

  // Send email notifications; failure does NOT delete the persisted enquiry.
  const emailResult = await sendEnquiryNotificationEmails({
    referenceNumber: insertedEnquiry.reference_number,
    customerName: input.customer_name,
    email: input.email,
    phone: input.phone,
    vehicleMake: input.vehicle_make,
    vehicleModel: input.vehicle_model,
    vehicleYear: input.vehicle_year || null,
    vehicleRegistration: input.vehicle_registration || null,
    serviceTitle: resolvedServiceTitle,
    ebayItemId: resolvedEbayItemId,
    faultDescription: input.fault_description,
    preferredContactMethod: input.preferred_contact_method,
    preferredDate: input.preferred_date || null,
    preferredTime: input.preferred_time || null,
    attachmentFilenames: attachments.map((a) => a.sanitizedFilename),
  });

  await supabase
    .from("enquiries")
    .update({
      email_notification_status: emailResult.status,
      email_error: emailResult.error,
    })
    .eq("id", insertedEnquiry.id);

  return {
    enquiryId: insertedEnquiry.id,
    referenceNumber: insertedEnquiry.reference_number,
    emailStatus: emailResult.status,
  };
}
