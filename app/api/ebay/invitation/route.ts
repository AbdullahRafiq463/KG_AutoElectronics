import { NextResponse } from "next/server";
import { begin, consume } from "@/lib/ebay/auth";
import { SITE_CONFIG } from "@/lib/config/site";
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("origin") !== SITE_CONFIG.url ||
      Number(req.headers.get("content-length") || 9999) > 200
    )
      throw Error();
    await consume(String((await req.formData()).get("invitation")), "invite");
    const { url, state } = await begin("seller");
    const res = NextResponse.redirect(url, 303);
    res.cookies.set("__Host-kg-ebay", "seller." + state, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    return new Response(
      "Invitation unavailable. Request a new link from the website owner.",
      { status: 403 },
    );
  }
}
