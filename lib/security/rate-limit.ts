import "server-only";

import crypto from "node:crypto";
import { RateLimitError } from "@/lib/errors/app-error";

interface WindowRecord {
  timestamps: number[];
}

const ipStore = new Map<string, WindowRecord>();
const duplicateStore = new Map<string, number>();

const MAX_STORE_SIZE = 5000;

function pruneMapIfNeeded() {
  if (ipStore.size > MAX_STORE_SIZE) {
    const cutoff = Date.now() - 15 * 60 * 1000;
    for (const [key, record] of ipStore.entries()) {
      const recent = record.timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        ipStore.delete(key);
      } else {
        record.timestamps = recent;
      }
    }
  }

  if (duplicateStore.size > MAX_STORE_SIZE) {
    const now = Date.now();
    for (const [key, expiresAt] of duplicateStore.entries()) {
      if (expiresAt <= now) {
        duplicateStore.delete(key);
      }
    }
  }
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

function hashKey(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

/**
 * Enforces an in-memory sliding-window rate limit per client IP and a short
 * duplicate-submission window per email + fault fingerprint.
 */
export function enforceEnquiryRateLimit(params: {
  ip: string;
  email: string;
  faultDescription: string;
  windowMs?: number;
  maxRequests?: number;
  duplicateCooldownMs?: number;
}): void {
  pruneMapIfNeeded();

  const now = Date.now();
  const windowMs = params.windowMs ?? 10 * 60 * 1000; // 10 minutes
  const maxRequests = params.maxRequests ?? 5;
  const duplicateCooldownMs = params.duplicateCooldownMs ?? 2 * 60 * 1000; // 2 minutes

  const ipKey = hashKey(`ip:${params.ip}`);
  const record = ipStore.get(ipKey) ?? { timestamps: [] };
  record.timestamps = record.timestamps.filter((t) => now - t < windowMs);

  if (record.timestamps.length >= maxRequests) {
    throw new RateLimitError(
      "Too many repair enquiries submitted from your connection. Please wait a few minutes or contact us on WhatsApp."
    );
  }

  const dupKey = hashKey(
    `dup:${params.email.trim().toLowerCase()}:${params.faultDescription.trim().toLowerCase().slice(0, 120)}`
  );
  const dupExpiresAt = duplicateStore.get(dupKey);
  if (dupExpiresAt && dupExpiresAt > now) {
    throw new RateLimitError(
      "A matching enquiry was already received moments ago. Please wait before submitting again."
    );
  }

  record.timestamps.push(now);
  ipStore.set(ipKey, record);
  duplicateStore.set(dupKey, now + duplicateCooldownMs);
}
