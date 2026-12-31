"use server";
import { RateLimitError } from "@/lib/errors/app-error";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createSupabaseServerClient as client } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/admin";
import { limit, extractClientIp } from "@/lib/security/rate-limit";
import { notify } from "@/lib/enquiries/service";
export async function login(f: FormData) {
  try {
    await limit("login:" + extractClientIp(await headers()), 8);
  } catch (error) {
    redirect(error instanceof RateLimitError
      ? "/admin?error=limited"
      : "/admin?error=unavailable");
  }
  const sb = await client();
  const { data, error } = await sb.auth.signInWithPassword({
    email: String(f.get("email")).trim(),
    password: String(f.get("password")),
  });
  if (!error && data.user) {
    try {
      await requireAdmin();
    } catch {
      await sb.auth.signOut({ scope: "local" });
      redirect("/admin?error=1");
    }
    redirect("/admin");
  }
  redirect("/admin?error=1");
}
export async function logout() {
  await (await client()).auth.signOut({ scope: "local" });
  redirect("/admin");
}
export async function save(f: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(f.get("id"));
  const enquiry_status = z
    .enum([
      "new",
      "reviewing",
      "in_progress",
      "awaiting_customer",
      "completed",
      "cancelled",
    ])
    .parse(f.get("status"));
  const internal_notes = z.string().max(5000).parse(f.get("notes"));
  const { error } = await (
    await client()
  )
    .from("enquiries")
    .update({ enquiry_status, internal_notes })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw Error("Update unavailable");
  revalidatePath("/admin");
}
export async function retry(f: FormData) {
  const admin = await requireAdmin();
  await limit("retry:" + admin.user.id, 20);
  await notify(z.uuid().parse(f.get("id")));
  revalidatePath("/admin");
}

export async function invitation() {
  if ((await requireAdmin()).profile.role !== "owner")
    throw Error("Owner required");
  const { begin } = await import("@/lib/ebay/auth");
  const { SITE_CONFIG } = await import("@/lib/config/site");
  const { state } = await begin("invite");
  return SITE_CONFIG.url + "/seller#" + state;
}
