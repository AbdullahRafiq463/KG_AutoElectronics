import { NextRequest, NextResponse } from "next/server";
import { complete, consume } from "@/lib/ebay/auth";
import { SITE_CONFIG } from "@/lib/config/site";
import { requireAdmin } from "@/lib/auth/admin";
export async function GET(req: NextRequest) {
  let outcome = "failed";
  try {
    const p = req.nextUrl.searchParams,
      state = p.get("state");
    if (
      !state ||
      state !== req.cookies.get("__Host-kg-ebay")?.value ||
      (await requireAdmin()).profile.role !== "owner"
    )
      throw Error();
    await consume(state);
    if (req.nextUrl.pathname.endsWith("/declined") || p.has("error"))
      outcome = "declined";
    else {
      await complete(p.get("code") || "");
      outcome = "connected";
    }
  } catch {}
  const res = NextResponse.redirect(
    SITE_CONFIG.url + "/admin?ebay=" + outcome,
    303,
  );
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set("__Host-kg-ebay", "", { secure: true, path: "/", maxAge: 0 });
  return res;
}
