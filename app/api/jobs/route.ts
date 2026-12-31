import { timingSafeEqual } from "node:crypto";
import { sync } from "@/lib/ebay/sync";
import { getCronSecret } from "@/lib/config/server-env";
import { createSupabaseAdminClient as db } from "@/lib/supabase/admin";
import { notify } from "@/lib/enquiries/service";
export const maxDuration = 60;
export async function GET(req: Request) {
  try {
    const header = req.headers.get("authorization");
    if (!header?.startsWith("Bearer ")) return new Response(null, { status: 401 });
    const auth = Buffer.from(header),
      expected = Buffer.from("Bearer " + getCronSecret());
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
      return new Response(null, { status: 401 });
    const due = await db()
      .from("enquiries")
      .select("id")
      .neq("email_notification_status", "sent")
      .lte("retry_after", new Date().toISOString())
      .order("retry_after")
      .limit(5);
    if (due.error) throw due.error;
    const results = await Promise.all(due.data.map((r) => notify(r.id)));
    const status =
      process.env.EBAY_SYNC_ENABLED === "true" ? await sync() : "disabled";
    return Response.json({ status, processed: results.length });
  } catch {
    return new Response("Job unavailable", { status: 503 });
  }
}
