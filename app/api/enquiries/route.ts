import { boundedBody, MAX_FILES_BYTES } from "@/lib/security/body";
import { NextResponse } from "next/server";
import { toPublicErrorResponse, ValidationError } from "@/lib/errors/app-error";
import { enquirySubmissionSchema } from "@/lib/enquiries/schema";
import { createEnquiry } from "@/lib/enquiries/service";
import {
  MAX_ATTACHMENTS_PER_ENQUIRY,
  validateUploadedAttachment,
  type ValidatedAttachment,
} from "@/lib/security/file-validation";
import { limit, extractClientIp } from "@/lib/security/rate-limit";

function getStringField(formData: FormData, key: string): string | undefined {
  const val = formData.get(key);
  return typeof val === "string" ? val : undefined;
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    await limit("ip:" + extractClientIp(request.headers), 10);
    const body = await boundedBody(request);
    let rawPayload: Record<string, unknown>;
    const rawFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await body.formData();
      rawPayload = {
        customer_name: getStringField(formData, "customer_name"),
        email: getStringField(formData, "email"),
        phone: getStringField(formData, "phone"),
        vehicle_make: getStringField(formData, "vehicle_make"),
        vehicle_model: getStringField(formData, "vehicle_model"),
        vehicle_year: getStringField(formData, "vehicle_year"),
        vehicle_registration: getStringField(formData, "vehicle_registration"),
        oem_part_number: getStringField(formData, "oem_part_number"),
        service_id: getStringField(formData, "service_id"),
        service_label: getStringField(formData, "service_label"),
        fault_description: getStringField(formData, "fault_description"),
        preferred_contact_method: getStringField(
          formData,
          "preferred_contact_method",
        ),
        preferred_date: getStringField(formData, "preferred_date"),
        preferred_time: getStringField(formData, "preferred_time"),
        source_page: getStringField(formData, "source_page"),
        website: getStringField(formData, "website"),
      };

      const fileEntries = formData.getAll("attachments");
      for (const entry of fileEntries) {
        if (entry instanceof File && entry.size > 0) {
          rawFiles.push(entry);
        }
      }
    } else if (contentType.includes("application/json")) {
      const json = await body.json().catch(() => null);
      if (!json || typeof json !== "object") {
        throw new ValidationError("Invalid JSON request body.");
      }
      rawPayload = json as Record<string, unknown>;
    } else {
      throw new ValidationError("Unsupported content type.");
    }

    // Remove empty optional strings before Zod validation
    for (const key of [
      "vehicle_year",
      "vehicle_registration",
      "service_id",
      "service_label",
      "preferred_date",
      "preferred_time",
      "source_page",
    ]) {
      if (rawPayload[key] === "") {
        delete rawPayload[key];
      }
    }

    const parsed = enquirySubmissionSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path.join(".") || "form";
        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      }
      throw new ValidationError(
        "Please check the highlighted enquiry fields.",
        {
          fields: fieldErrors,
        },
      );
    }

    // Honeypot anti-spam check
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      throw new ValidationError("Unable to process submission.");
    }

    await limit("email:" + parsed.data.email.toLowerCase(), 5);
    if (rawFiles.reduce((n, f) => n + f.size, 0) > MAX_FILES_BYTES)
      throw new ValidationError("Attachments must total 4 MB or less.");
    if (rawFiles.length > MAX_ATTACHMENTS_PER_ENQUIRY) {
      throw new ValidationError(
        `You can upload at most ${MAX_ATTACHMENTS_PER_ENQUIRY} attachments per enquiry.`,
      );
    }

    const validatedAttachments: ValidatedAttachment[] = [];
    for (const file of rawFiles) {
      validatedAttachments.push(await validateUploadedAttachment(file));
    }

    const result = await createEnquiry(parsed.data, validatedAttachments);

    return NextResponse.json(
      {
        ok: true,
        attachmentsReady: result.attachmentsReady,
        referenceNumber: result.referenceNumber,
      },
      { status: 201 },
    );
  } catch (error) {
    const { status, body } = toPublicErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
