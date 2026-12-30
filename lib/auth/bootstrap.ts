import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { User } from "@supabase/supabase-js";

// Optional one-time bootstrap, pinned to the verified Auth UUID and mailbox.
// No signup, role input or user metadata can select an owner.
export async function bootstrapOwner(user: User) {
  const expectedId = process.env.KG_INITIAL_OWNER_ID;
  const expectedEmail =
    process.env.KG_INITIAL_OWNER_EMAIL?.trim().toLowerCase();
  if (
    !expectedId ||
    !expectedEmail ||
    user.id !== expectedId ||
    !user.email_confirmed_at ||
    user.email?.toLowerCase() !== expectedEmail
  )
    return;
  const db = createSupabaseAdminClient();
  const existing = await db
    .from("admin_profiles")
    .select("user_id", { head: true, count: "exact" });
  if (existing.error || existing.count !== 0) return;
  const { error } = await db
    .from("admin_profiles")
    .insert({
      user_id: user.id,
      email: expectedEmail,
      role: "owner",
      is_active: true,
    });
  if (error) throw Error("Owner setup unavailable");
}
