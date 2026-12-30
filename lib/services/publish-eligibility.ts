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
  environment: EbayEnvironment;
}

export interface PublishEvaluationResult {
  eligible: boolean;
  reasons: string[];
  warnings: string[];
}

export function listingURL(
  input: string,
  environment: EbayEnvironment,
  id: string,
) {
  if (
    !/^[1-9][0-9]{8,14}$/.test(id) ||
    !["production", "sandbox"].includes(environment) ||
    input.length > 2048 ||
    /%(?![a-f0-9]{2})/i.test(input)
  )
    return null;
  const match =
    /^https:\/\/(?:www\.)?(sandbox\.)?(ebay\.co\.uk|ebay\.com)\/itm\/(?:[a-zA-Z0-9_-]+\/)?([0-9]+)\/?(?:\?[a-zA-Z0-9_%&=.+-]+)?$/.exec(
      input,
    );
  if (
    !match ||
    Boolean(match[1]) !== (environment === "sandbox") ||
    match[3] !== id
  )
    return null;
  return "https://www." + (match[1] || "") + match[2] + "/itm/" + id;
}
export function approvedImage(input: unknown): input is string {
  return (
    typeof input === "string" &&
    input.length <= 512 &&
    /^https:\/\/i\.ebayimg\.com\/images\/g\/[a-zA-Z0-9_~-]+\/s-l[0-9]{2,4}\.(jpg|jpeg|png|webp)$/.test(
      input,
    )
  );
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
  candidate: PublishCandidate,
): PublishEvaluationResult {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const env = candidate.environment;

  const trimmedItemId = candidate.ebay_item_id?.trim() ?? "";
  if (!trimmedItemId || !/^\d{6,20}$/.test(trimmedItemId)) {
    reasons.push("Missing or malformed eBay Item ID.");
  }

  if (candidate.listing_status !== "active" || !candidate.is_active) {
    reasons.push(
      `Listing status is '${candidate.listing_status}' (not active).`,
    );
  }

  if (!candidate.title || candidate.title.trim().length < 3) {
    reasons.push("Missing or overly short listing title.");
  }

  if (env !== "production") reasons.push("Sandbox preview only.");
  if (!listingURL(candidate.listing_url || "", env, trimmedItemId)) {
    reasons.push("Missing or invalid listing-specific eBay item URL.");
  }

  if (
    candidate.price_amount === null ||
    candidate.price_amount === undefined ||
    !Number.isFinite(candidate.price_amount) ||
    candidate.price_amount <= 0
  ) {
    warnings.push(
      "Missing or non-positive listing price; UI will defer price display to eBay.",
    );
  }

  if (!candidate.currency || !/^[A-Z]{3}$/.test(candidate.currency.trim())) {
    warnings.push("Missing or non-ISO currency code.");
  }

  if (!approvedImage(candidate.primary_image_url)) {
    warnings.push(
      "Missing or invalid primary image URL; UI will use fallback artwork.",
    );
  }

  const descriptionLength =
    candidate.description_text?.trim().length ??
    candidate.short_description?.trim().length ??
    0;
  if (descriptionLength < 10) {
    warnings.push(
      "Listing text description is empty or very short (e.g. image-only HTML template).",
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    warnings,
  };
}
