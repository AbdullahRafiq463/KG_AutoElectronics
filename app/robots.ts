import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return process.env.SITE_INDEXABLE === "true"
    ? {
        rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
        sitemap: "https://kgautoelectronics.com/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
