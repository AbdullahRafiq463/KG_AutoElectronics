import "server-only";
import {
  approvedImage,
  listingURL,
  evaluateListingPublishEligibility,
} from "@/lib/services/publish-eligibility";
import { sanitizeEbayHtml } from "@/lib/security/sanitize-html";
import type { Xml } from "./trading";
import type { EbayEnvironment } from "@/lib/types/database";
import sanitize from "sanitize-html";
const plain = (s: string) =>
  sanitize(s, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
function pairs(list?: Xml) {
  return Object.fromEntries(
    (list?.all("NameValueList") || [])
      .map(
        (n) =>
          [
            plain(n.text("Name")),
            n.all("Value").map((v) => plain(v.value)),
          ] as const,
      )
      .filter(
        ([k]) => k && !["__proto__", "constructor", "prototype"].includes(k),
      ),
  );
}
export function normalize(
  item: Xml,
  id: string,
  environment: EbayEnvironment,
  seller: string,
) {
  if (
    item.text("ItemID") !== id ||
    item.text("Seller.UserID") !== seller ||
    item.text("Site") !== "UK" ||
    item.text("SellingStatus.ListingStatus") !== "Active"
  )
    throw Error("Verify listing");
  const listing_url = listingURL(
    item.text("ListingDetails.ViewItemURL"),
    environment,
    id,
  );
  if (!listing_url) throw Error("Invalid URL");
  const images = (item.at("PictureDetails")?.all("PictureURL") || [])
    .map((x) => x.value.trim())
    .filter(approvedImage)
    .map((url) => ({ url }));
  const price = item.at("SellingStatus.CurrentPrice"),
    currency = price?.attrs.currencyID;
  const description_html = sanitizeEbayHtml(item.text("Description"));
  const description_text = plain(
    (description_html || "").replace(/<[^>]*>/g, " "),
  );
  const variations = item.at("Variations")?.all("Variation") || [];
  const specifics = pairs(item.at("ItemSpecifics"));
  const compatibility = (
    item.at("ItemCompatibilityList")?.all("Compatibility") || []
  ).map(pairs);
  const row = {
    environment,
    ebay_item_id: id,
    title: plain(item.text("Title")),
    listing_url,
    images,
    primary_image_url: images[0]?.url || null,
    price_amount:
      currency === "GBP" && Number(price?.value) > 0 && !variations.length
        ? Number(price?.value)
        : null,
    currency: "GBP",
    description_text,
    description_html,
    short_description: description_text.slice(0, 200),
    listing_status: "active" as const,
    is_active: true,
    ebay_category_id: item.text("PrimaryCategory.CategoryID") || null,
    ebay_category_name: plain(item.text("PrimaryCategory.CategoryName")),
    item_specifics: {
      ...specifics,
      compatibility,
      variations: variations.map((v) => pairs(v.at("VariationSpecifics"))),
    },
    slug: "repair-" + id,
    source_created_at: item.text("ListingDetails.StartTime") || null,
    last_synced_at: new Date().toISOString(),
    detail_synced_at: new Date().toISOString(),
  };
  const result = evaluateListingPublishEligibility(row);
  return {
    ...row,
    is_published:
      result.eligible && process.env.EBAY_DISPLAY_APPROVED === "true",
    publish_block_reasons: result.reasons,
    sync_warnings: result.warnings,
  };
}
export function validManifest(ids: string[], expected: number) {
  return (
    Number.isSafeInteger(expected) &&
    expected > 0 &&
    ids.length === expected &&
    new Set(ids).size === expected &&
    ids.every((id) => /^[1-9][0-9]{8,14}$/.test(id))
  );
}
