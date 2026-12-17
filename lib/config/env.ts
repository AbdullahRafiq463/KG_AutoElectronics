import { z } from "zod";
import { ConfigurationError } from "@/lib/errors/app-error";

const publicSupabaseSchema = z
  .object({
    url: z.string().url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL."),
    publishableKey: z.string().min(1).optional(),
    anonKey: z.string().min(1).optional(),
  })
  .refine((val) => Boolean(val.publishableKey || val.anonKey), {
    message:
      "Either NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY must be configured.",
  });

export interface PublicSupabaseEnv {
  url: string;
  key: string;
}

export function getPublicSupabaseEnv(): PublicSupabaseEnv {
  const parsed = publicSupabaseSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || undefined,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || undefined,
  });

  if (!parsed.success) {
    throw new ConfigurationError(
      "Supabase public environment variables are missing or invalid.",
      { issues: parsed.error.issues.map((issue) => issue.message) }
    );
  }

  return {
    url: parsed.data.url,
    key: (parsed.data.publishableKey ?? parsed.data.anonKey)!,
  };
}
