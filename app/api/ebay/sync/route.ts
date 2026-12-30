import { requireAdmin } from "@/lib/auth/admin";
import { sync } from "@/lib/ebay/sync";
import { SITE_CONFIG } from "@/lib/config/site";
export const maxDuration = 60;
export async function POST(req: Request) {
  if (req.headers.get("origin") !== SITE_CONFIG.url)
    return new Response(null, { status: 403 });
  try {
    const session = await requireAdmin();
    const result = await sync(session.user.id);
    return Response.redirect(SITE_CONFIG.url + "/admin?sync=" + result, 303);
  } catch {
    return new Response(
      "Check administrator access, seller connection and sync history.",
      { status: 409 },
    );
  }
}
