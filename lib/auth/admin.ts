import "server-only";

import type { User } from "@supabase/supabase-js";
import { AuthenticationError, AuthorizationError, DatabaseError } from "@/lib/errors/app-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AdminProfileRow } from "@/lib/types/database";

export interface AdminSession {
  user: User;
  profile: AdminProfileRow;
}

/**
 * Verifies the caller via Supabase Auth (`getUser`, validating the JWT with Supabase)
 * and checks for an active `admin_profiles` record.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("admin_profiles")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle<AdminProfileRow>();

  if (profileError) {
    throw new DatabaseError("Failed to verify administrator profile.", {
      code: profileError.code,
    });
  }

  if (!profile) {
    return null;
  }

  return { user, profile };
}

export async function requireAdmin(): Promise<AdminSession> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AuthenticationError("Administrator sign-in is required.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("admin_profiles")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle<AdminProfileRow>();

  if (profileError) {
    throw new DatabaseError("Failed to verify administrator privileges.", {
      code: profileError.code,
    });
  }

  if (!profile) {
    throw new AuthorizationError("Your account does not have active administrator access.");
  }

  return { user, profile };
}
