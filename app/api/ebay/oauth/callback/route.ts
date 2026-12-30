import { NextRequest, NextResponse } from "next/server";
import { complete, consume } from "@/lib/ebay/auth";
import { SITE_CONFIG } from "@/lib/config/site";
import { requireAdmin } from "@/lib/auth/admin";
export async function GET(req: NextRequest) {
  let outcome = "failed";
  let invited = false;
  try {
    const p = req.nextUrl.searchParams,
      state = p.get("state");
    const cookie = req.cookies.get("__Host-kg-ebay")?.value;
    invited = cookie === "seller." + state;
    if (
      !state ||
      (!invited &&
        (state !== cookie || (await requireAdmin()).profile.role !== "owner"))
    )
      throw Error();
    await consume(state, invited ? "seller" : "owner");
    if (req.nextUrl.pathname.endsWith("/declined") || p.has("error"))
      outcome = "declined";
    else {
      await complete(p.get("code") || "");
      outcome = "connected";
    }
  } catch {}
  const res = invited
    ? new NextResponse(
        outcome === "connected"
          ? "Your eBay account is connected. You may close this window."
          : "The connection was not completed. Ask the owner for a fresh link.",
        { headers: { "Content-Type": "text/plain; charset=utf-8" } },
      )
    : NextResponse.redirect(SITE_CONFIG.url + "/admin?ebay=" + outcome, 303);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set("__Host-kg-ebay", "", { secure: true, path: "/", maxAge: 0 });
  return res;
}
