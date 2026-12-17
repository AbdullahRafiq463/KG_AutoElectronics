import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getServerSupabaseEnv } from "@/lib/config/server-env";

/**
 * Privileged Supabase client using the service-role key.
 * Must NEVER be imported from client components or exposed to the browser.
 */
export function createSupabaseAdminClient() {
  const { url, serviceRoleKey } = getServerSupabaseEnv();

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
