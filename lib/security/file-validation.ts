import "server-only";

import crypto from "node:crypto";
import path from "node:path";
import { ValidationError } from "@/lib/errors/app-error";

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ATTACHMENTS_PER_ENQUIRY = 3;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

export type AllowedAttachmentMimeType =
  (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];

const EXTENSION_BY_MIME: Record<AllowedAttachmentMimeType, readonly string[]> =
  {
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "application/pdf": [".pdf"],
  };

const CANONICAL_EXT_BY_MIME: Record<AllowedAttachmentMimeType, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "application/pdf": ".pdf",
};

export interface ValidatedAttachment {
  originalFilename: string;
  sanitizedFilename: string;
  mimeType: AllowedAttachmentMimeType;
  sizeBytes: number;
  buffer: Buffer;
}

function matchesMagicBytes(
  buffer: Buffer,
  mimeType: AllowedAttachmentMimeType,
): boolean {
  if (buffer.length < 8) return false;

  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimeType === "application/pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  return false;
}

export function sanitizeFilename(rawName: string): string {
  const baseName = path.basename(rawName || "attachment").trim();
  const cleaned = baseName
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_");
  return cleaned.slice(0, 120) || "attachment";
}

export async function validateUploadedAttachment(
  file: File,
): Promise<ValidatedAttachment> {
  if (file.size <= 0) {
    throw new ValidationError(`Attachment "${file.name}" is empty.`);
  }

  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new ValidationError(
      `Attachment "${file.name}" exceeds the 5 MB per-file size limit.`,
    );
  }

  const mimeType = file.type as AllowedAttachmentMimeType;
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.includes(mimeType)) {
    throw new ValidationError(
      `Attachment "${file.name}" has an unsupported file type. Only JPEG, PNG, and PDF files are permitted.`,
    );
  }

  const ext = path.extname(file.name).toLowerCase();
  const allowedExts = EXTENSION_BY_MIME[mimeType];
  if (!allowedExts.includes(ext)) {
    throw new ValidationError(
      `Attachment "${file.name}" extension does not match its declared file type.`,
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!matchesMagicBytes(buffer, mimeType)) {
    throw new ValidationError(
      `Attachment "${file.name}" failed content signature verification.`,
    );
  }

  const sanitizedFilename = sanitizeFilename(file.name);

  return {
    originalFilename: file.name.slice(0, 200) || sanitizedFilename,
    sanitizedFilename,
    mimeType,
    sizeBytes: buffer.length,
    buffer,
  };
}

export function buildPrivateAttachmentPath(
  enquiryId: string,
  mimeType: AllowedAttachmentMimeType,
): string {
  const ext = CANONICAL_EXT_BY_MIME[mimeType];
  const randomId = crypto.randomUUID();
  return `enquiries/${enquiryId}/${randomId}${ext}`;
}
