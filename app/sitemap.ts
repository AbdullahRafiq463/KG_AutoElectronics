import { catalogue } from "@/lib/services/catalogue";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  if (process.env.SITE_INDEXABLE !== "true") return [];
  const paths = [
    "/",
    "/services",
    "/about",
    "/gallery",
    "/process",
    "/why-us",
    "/privacy-policy",
    "/terms-of-service",
  ];
  if (process.env.EBAY_INDEX_APPROVED === "true")
    for (const r of await catalogue()) paths.push("/services/" + r.slug);
  return paths.map((path) => ({ url: "https://kgautoelectronics.com" + path }));
}
