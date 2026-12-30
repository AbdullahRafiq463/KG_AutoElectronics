import { requireAdmin } from "@/lib/auth/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function GET() {
  try {
    await requireAdmin();
    const { data, error } = await (
      await createSupabaseServerClient()
    )
      .from("ebay_connection_status")
      .select(
        "environment,is_connected,last_successful_sync_at,last_sync_status,refresh_token_expires_at",
      );
    if (error) throw error;
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 403 });
  }
}
