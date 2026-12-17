import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { DatabaseError } from "@/lib/errors/app-error";

export interface DatabaseHealthResult {
  connected: boolean;
  checkedAt: string;
  schemaReady: boolean;
}

/**
 * Non-destructive database connectivity check for server diagnostics.
 * Never returns credentials or raw Postgres errors to callers.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealthResult> {
  const supabase = createSupabaseAdminClient();
  const checkedAt = new Date().toISOString();

  const { error } = await supabase
    .from("service_categories")
    .select("id", { head: true, count: "exact" })
    .limit(1);

  if (error) {
    // 42P01 / PGRST205 indicates reachable Postgres/PostgREST before migrations run.
    if (error.code === "42P01" || error.code === "PGRST205") {
      return {
        connected: true,
        checkedAt,
        schemaReady: false,
      };
    }

    throw new DatabaseError("Unable to verify Supabase database connectivity.", {
      code: error.code,
    });
  }

  return {
    connected: true,
    checkedAt,
    schemaReady: true,
  };
}
