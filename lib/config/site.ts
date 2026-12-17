const DEFAULT_SITE_URL = "https://kgautoelectronics.vercel.app";

function normalizeSiteUrl(rawUrl: string | undefined): string {
  const candidate = rawUrl?.trim() || DEFAULT_SITE_URL;
  return candidate.replace(/\/+$/, "");
}

export const SITE_CONFIG = {
  url: normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  name: "KG Auto Electronics",
  legalName: "KG Auto Electronics Ltd",
  email: "kgautoelectronics@gmail.com",
  phoneDisplay: "0730 5330916",
  phoneE164: "+447305330916",
  whatsappNumber: "447305330916",
  whatsappUrl: "https://wa.me/447305330916",
  ebaySellerProfileUrl: "https://www.ebay.co.uk/usr/kgautoelectronics",
  address: {
    street: "18 Halliwell Avenue",
    locality: "Oldham",
    region: "Greater Manchester",
    postalCode: "OL8 3DL",
    country: "United Kingdom",
    countryCode: "GB",
  },
} as const;

export function buildAbsoluteUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_CONFIG.url}${cleanPath}`;
}
