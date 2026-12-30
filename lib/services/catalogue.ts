import "server-only";
import { cache } from "react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { approvedImage, listingURL } from "./publish-eligibility";
import type { Tables } from "@/lib/types/supabase.generated";
export const display = () =>
  process.env.EBAY_DISPLAY_APPROVED === "true" &&
  process.env.EBAY_ENV === "production";
export const direct = () =>
  display() && process.env.EBAY_ENQUIRIES_APPROVED === "true";
type Safe = Pick<
  Tables<"services">,
  | "id"
  | "title"
  | "slug"
  | "description_text"
  | "listing_url"
  | "price_amount"
  | "currency"
  | "ebay_item_id"
  | "ebay_category_name"
  | "primary_image_url"
  | "images"
  | "item_specifics"
  | "last_synced_at"
>;
export function project(r: Safe) {
  const url = listingURL(r.listing_url, "production", r.ebay_item_id);
  if (!url || r.slug !== "repair-" + r.ebay_item_id || !r.title.trim())
    return null;
  const images = Array.isArray(r.images)
    ? r.images.flatMap((i) =>
        typeof i === "object" && i && "url" in i && approvedImage(i.url)
          ? [i.url]
          : [],
      )
    : [];
  const pairs = (obj: unknown): [string, string][] =>
    !obj || typeof obj !== "object"
      ? []
      : Object.entries(obj).flatMap(([key, values]) =>
          Array.isArray(values) &&
          values.length &&
          values.every((v) => typeof v === "string")
            ? [[key, values.join(", ")] as [string, string]]
            : [],
        );
  const specs = pairs(r.item_specifics);
  const raw =
    r.item_specifics &&
    typeof r.item_specifics === "object" &&
    "compatibility" in r.item_specifics
      ? r.item_specifics.compatibility
      : null;
  const fit = Array.isArray(raw)
    ? raw
        .map((row) =>
          pairs(row)
            .map(([k, v]) => k + " " + v)
            .join(" · "),
        )
        .filter(Boolean)
    : [];
  const makes = [
    ...new Set(
      [...(Array.isArray(raw) ? raw.flatMap(pairs) : []), ...specs]
        .filter(([k]) => /^(make|manufacturer|brand)$/i.test(k))
        .map(([, v]) => v),
    ),
  ];
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    url,
    images,
    specs,
    fit,
    makes,
    category: r.ebay_category_name || "",
    description: r.description_text || "",
    updated: r.last_synced_at,
    amount: r.currency === "GBP" ? r.price_amount : null,
  };
}
export type Listing = NonNullable<ReturnType<typeof project>>;
export const catalogue = cache(async () => {
  const rows: Listing[] = [];
  if (!display()) return rows;
  const client = createSupabaseAdminClient();
  for (let start = 0; start < 10000; start += 100) {
    const result = await client
      .from("services")
      .select(
        "id,title,slug,description_text,listing_url,price_amount,currency,ebay_item_id,ebay_category_name,primary_image_url,images,item_specifics,last_synced_at",
      )
      .eq("environment", "production")
      .eq("listing_status", "active")
      .eq("is_active", true)
      .eq("is_published", true)
      .gte("last_synced_at", new Date(Date.now() - 21600000).toISOString())
      .lte("last_synced_at", new Date().toISOString())
      .order("id")
      .range(start, start + 99);
    if (result.error) throw Error("Catalogue temporarily unavailable");
    for (const row of result.data) {
      const safe = project(row);
      if (safe) rows.push(safe);
    }
    if (result.data.length < 100) break;
  }
  return rows;
});
export const price = (n: number | null) =>
  n && n > 0
    ? new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "GBP",
      }).format(n)
    : "Request a quote";
