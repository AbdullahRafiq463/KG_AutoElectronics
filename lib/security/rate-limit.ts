import "server-only";
import { createHmac } from "node:crypto";
import { getServerSupabaseEnv } from "@/lib/config/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { DatabaseError, RateLimitError } from "@/lib/errors/app-error";

export function fingerprint(value: string) {
  return createHmac("sha256", getServerSupabaseEnv().serviceRoleKey)
    .update("kg-enquiry/" + value)
    .digest("hex");
}
export async function limit(key: string, quota: number, seconds = 600) {
  const { data, error } = await createSupabaseAdminClient().rpc(
    "consume_enquiry_limit",
    { key_hash: fingerprint(key), quota, seconds },
  );
  if (error) throw new DatabaseError("Cannot verify submission limits.");
  if (data !== true)
    throw new RateLimitError(
      "Too many requests. Please wait before trying again.",
    );
}
export function extractClientIp(headers: Headers) {
  return (
    headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}
