import { requireAdmin } from "@/lib/auth/admin";
import { begin } from "@/lib/ebay/auth";
import { NextResponse } from "next/server";
import { SITE_CONFIG } from "@/lib/config/site";
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("origin") !== SITE_CONFIG.url ||
      (await requireAdmin()).profile.role !== "owner"
    )
      return new Response(null, { status: 403 });
    const { state, url } = await begin();
    const res = NextResponse.redirect(url, 303);
    res.cookies.set("__Host-kg-ebay", state, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return res;
  } catch {
    return new Response(
      "Connection unavailable. Check the owner account and server configuration.",
      { status: 403 },
    );
  }
}
