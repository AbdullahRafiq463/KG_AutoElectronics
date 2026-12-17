import "server-only";

import { z } from "zod";
import { ConfigurationError } from "@/lib/errors/app-error";
import { getPublicSupabaseEnv, type PublicSupabaseEnv } from "@/lib/config/env";
import type { EbayEnvironment } from "@/lib/types/database";

const serviceRoleSchema = z.object({
  serviceRoleKey: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required."),
});

const ebayEnvSchema = z.enum(["sandbox", "production"]);

const ebayCredentialsSchema = z.object({
  environment: ebayEnvSchema,
  clientId: z.string().min(1, "eBay Client ID is required."),
  clientSecret: z.string().min(1, "eBay Client Secret is required."),
  devId: z.string().min(1, "eBay Dev ID is required."),
  ruName: z.string().min(1, "eBay RuName is required."),
  stateSecret: z
    .string()
    .min(32, "EBAY_OAUTH_STATE_SECRET must be at least 32 characters."),
  tokenEncryptionKey: z
    .string()
    .min(32, "EBAY_TOKEN_ENCRYPTION_KEY must be at least 32 characters."),
});

const emailEnvSchema = z.object({
  resendApiKey: z.string().min(1, "RESEND_API_KEY is required."),
  notificationEmail: z
    .string()
    .email("ENQUIRY_NOTIFICATION_EMAIL must be a valid email."),
  fromEmail: z.string().min(3, "EMAIL_FROM is required."),
});

const cronEnvSchema = z.object({
  cronSecret: z.string().min(16, "CRON_SECRET must be at least 16 characters."),
});

export interface ServerSupabaseEnv extends PublicSupabaseEnv {
  serviceRoleKey: string;
}

export type EbayEnvConfig = z.infer<typeof ebayCredentialsSchema>;
export type EmailEnvConfig = z.infer<typeof emailEnvSchema>;

export function getServerSupabaseEnv(): ServerSupabaseEnv {
  const publicEnv = getPublicSupabaseEnv();
  const parsed = serviceRoleSchema.safeParse({
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  });

  if (!parsed.success) {
    throw new ConfigurationError(
      "SUPABASE_SERVICE_ROLE_KEY is missing or invalid.",
      { issues: parsed.error.issues.map((issue) => issue.message) }
    );
  }

  return {
    ...publicEnv,
    serviceRoleKey: parsed.data.serviceRoleKey,
  };
}

export function getEbayEnvironment(): EbayEnvironment {
  const raw = process.env.EBAY_ENV?.trim().toLowerCase() || "sandbox";
  const parsed = ebayEnvSchema.safeParse(raw);

  if (!parsed.success) {
    throw new ConfigurationError("EBAY_ENV must be 'sandbox' or 'production'.");
  }

  return parsed.data;
}

export function getEbayEnvConfig(
  targetEnv: EbayEnvironment = getEbayEnvironment()
): EbayEnvConfig {
  const prefix = targetEnv === "production" ? "EBAY_PRODUCTION" : "EBAY_SANDBOX";

  const parsed = ebayCredentialsSchema.safeParse({
    environment: targetEnv,
    clientId: process.env[`${prefix}_CLIENT_ID`]?.trim(),
    clientSecret: process.env[`${prefix}_CLIENT_SECRET`]?.trim(),
    devId: process.env[`${prefix}_DEV_ID`]?.trim(),
    ruName: process.env[`${prefix}_RUNAME`]?.trim(),
    stateSecret: process.env.EBAY_OAUTH_STATE_SECRET?.trim(),
    tokenEncryptionKey: process.env.EBAY_TOKEN_ENCRYPTION_KEY?.trim(),
  });

  if (!parsed.success) {
    throw new ConfigurationError(
      `eBay ${targetEnv} credentials are missing or invalid.`,
      { issues: parsed.error.issues.map((issue) => issue.message) }
    );
  }

  return parsed.data;
}

export function getEmailEnvConfig(): EmailEnvConfig {
  const parsed = emailEnvSchema.safeParse({
    resendApiKey: process.env.RESEND_API_KEY?.trim(),
    notificationEmail:
      process.env.ENQUIRY_NOTIFICATION_EMAIL?.trim() || "kgautoelectronics@gmail.com",
    fromEmail: process.env.EMAIL_FROM?.trim(),
  });

  if (!parsed.success) {
    throw new ConfigurationError(
      "Email notification environment variables are missing or invalid.",
      { issues: parsed.error.issues.map((issue) => issue.message) }
    );
  }

  return parsed.data;
}

export function getCronSecret(): string {
  const parsed = cronEnvSchema.safeParse({
    cronSecret: process.env.CRON_SECRET?.trim(),
  });

  if (!parsed.success) {
    throw new ConfigurationError("CRON_SECRET is missing or too short.");
  }

  return parsed.data.cronSecret;
}
