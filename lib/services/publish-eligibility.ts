import type { EbayEnvironment, ListingStatus } from "@/lib/types/database";

export interface PublishCandidate {
  ebay_item_id: string | null | undefined;
  title: string | null | undefined;
  listing_status: ListingStatus;
  is_active: boolean;
  listing_url: string | null | undefined;
  price_amount: number | null | undefined;
  currency: string | null | undefined;
  primary_image_url: string | null | undefined;
  short_description: string | null | undefined;
  description_text: string | null | undefined;
  environment?: EbayEnvironment;
}

export interface PublishEvaluationResult {
  eligible: boolean;
  reasons: string[];
  warnings: string[];
}

const ALLOWED_EBAY_HOST_SUFFIXES = [".ebay.co.uk", ".ebay.com"];
const SELLER_PROFILE_PATH_PREFIX = "/usr/";

function isValidListingUrl(rawUrl: string | null | undefined, env: EbayEnvironment): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();
    const isProductionHost = ALLOWED_EBAY_HOST_SUFFIXES.some(
      (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix)
    );
    const isSandboxHost =
      env === "sandbox" &&
      (hostname.endsWith(".sandbox.ebay.com") || hostname.endsWith(".sandbox.ebay.co.uk"));

    if (!isProductionHost && !isSandboxHost) {
      return false;
    }

    // Reject generic seller profile URLs; each service must link to its own item page.
    if (parsed.pathname.toLowerCase().startsWith(SELLER_PROFILE_PATH_PREFIX)) {
      return false;
    }

    return parsed.pathname.length > 1;
  } catch {
    return false;
  }
}

function isValidHttpUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Deterministic auto-publishing rule for synchronized eBay listings.
 *
 * Hard requirements (`reasons`, must all pass to set `is_published = true`):
 * 1. Valid non-empty `ebay_item_id` (digits-only eBay Item ID).
 * 2. `listing_status === "active"` and `is_active === true`.
 * 3. Non-empty `title` (>= 3 chars).
 * 4. Valid item-specific eBay `listing_url` (never a `/usr/` seller profile).
 *
 * Soft quality checks (`warnings`, logged for diagnostics without hiding
 * legitimate repair listings such as variation listings or image-based HTML
 * descriptions where plain-text extraction may be short):
 * - Missing/non-positive price or non-ISO currency (UI renders "See eBay Listing").
 * - Missing/invalid `primary_image_url` (UI renders branded fallback image).
 * - Empty/very short `description_text` (UI renders title, specs, and eBay link).
 */
export function evaluateListingPublishEligibility(
  candidate: PublishCandidate
): PublishEvaluationResult {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const env = candidate.environment ?? "production";

  const trimmedItemId = candidate.ebay_item_id?.trim() ?? "";
  if (!trimmedItemId || !/^\d{6,20}$/.test(trimmedItemId)) {
    reasons.push("Missing or malformed eBay Item ID.");
  }

  if (candidate.listing_status !== "active" || !candidate.is_active) {
    reasons.push(`Listing status is '${candidate.listing_status}' (not active).`);
  }

  if (!candidate.title || candidate.title.trim().length < 3) {
    reasons.push("Missing or overly short listing title.");
  }

  if (!isValidListingUrl(candidate.listing_url, env)) {
    reasons.push("Missing or invalid listing-specific eBay item URL.");
  }

  if (
    candidate.price_amount === null ||
    candidate.price_amount === undefined ||
    !Number.isFinite(candidate.price_amount) ||
    candidate.price_amount <= 0
  ) {
    warnings.push("Missing or non-positive listing price; UI will defer price display to eBay.");
  }

  if (!candidate.currency || !/^[A-Z]{3}$/.test(candidate.currency.trim())) {
    warnings.push("Missing or non-ISO currency code.");
  }

  if (!isValidHttpUrl(candidate.primary_image_url)) {
    warnings.push("Missing or invalid primary image URL; UI will use fallback artwork.");
  }

  const descriptionLength =
    candidate.description_text?.trim().length ??
    candidate.short_description?.trim().length ??
    0;
  if (descriptionLength < 10) {
    warnings.push("Listing text description is empty or very short (e.g. image-only HTML template).");
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    warnings,
  };
}
