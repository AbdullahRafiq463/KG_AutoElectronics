import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { getEbayEnvConfig, type EbayEnvConfig } from "@/lib/config/server-env";
import { createSupabaseAdminClient as db } from "@/lib/supabase/admin";
import { host, trading } from "./trading";
import { seal, open } from "./vault";
import { z } from "zod";

const scope = "https://api.ebay.com/oauth/api_scope";
const date = (seconds = 0) =>
  new Date(Date.now() + seconds * 1000).toISOString();
export function config() {
  const c = getEbayEnvConfig();
  if (
    c.environment === "production" &&
    process.env.EBAY_PRODUCTION_AUTH_APPROVED !== "true"
  )
    throw Error("Production disabled");
  const seller =
    process.env["EBAY_" + c.environment.toUpperCase() + "_SELLER_ID"]?.trim();
  if (!seller || !/^[a-f0-9]{64}$/i.test(c.tokenEncryptionKey))
    throw Error("Check identity settings");
  return { ...c, seller };
}
const digest = (c: EbayEnvConfig, state: string) =>
  createHmac("sha256", c.stateSecret)
    .update(c.environment + ":" + state)
    .digest("hex");
export async function begin(purpose: "owner" | "seller" | "invite" = "owner") {
  const c = config(),
    state = randomBytes(32).toString("hex");
  const { error } = await db()
    .from("ebay_connection_status")
    .update({
      state_digest: digest(c, purpose + ":" + state),
      state_deadline: date(600),
    })
    .eq("environment", c.environment)
    .select("environment")
    .single();
  if (error) throw Error("State unavailable");
  return {
    state,
    url:
      "https://auth." +
      host(c) +
      "/oauth2/authorize?" +
      new URLSearchParams({
        client_id: c.clientId,
        redirect_uri: c.ruName,
        response_type: "code",
        scope,
        state,
      }),
  };
}
export async function consume(
  state: string,
  purpose: "owner" | "seller" | "invite" = "owner",
) {
  const c = config();
  if (!/^[a-f0-9]{64}$/.test(state)) throw Error("Invalid callback");
  const { error } = await db()
    .from("ebay_connection_status")
    .update({ state_digest: null, state_deadline: null })
    .eq("environment", c.environment)
    .eq("state_digest", digest(c, purpose + ":" + state))
    .gt("state_deadline", date())
    .select("environment")
    .single();
  if (error) throw Error("Expired callback");
}
const schema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token: z.string().min(1).optional(),
  refresh_token_expires_in: z.number().positive().optional(),
});
async function exchange(
  c: ReturnType<typeof config>,
  params: Record<string, string>,
  prior?: {
    refresh_token_encrypted: string;
    refresh_token_expires_at: string | null;
  },
) {
  const environment = c.environment;
  const response = await fetch(
    "https://api." + host(c) + "/identity/v1/oauth2/token",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(c.clientId + ":" + c.clientSecret).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(params),
    },
  );
  const body = await response.json();
  if (!response.ok) {
    if (prior && body.error === "invalid_grant")
      await db()
        .from("ebay_connection_status")
        .update({ is_connected: false, last_error: "Reconnect seller" })
        .eq("environment", environment);
    throw Error("Consent unavailable");
  }
  const t = schema.parse(body);
  const seller = (await trading(c, t.access_token, "GetUser")).text(
    "User.UserID",
  );
  if (seller !== c.seller) throw Error("Unexpected account");
  const refresh = t.refresh_token
    ? seal(c.tokenEncryptionKey, environment + ":refresh", t.refresh_token)
    : prior?.refresh_token_encrypted;
  if (!refresh) throw Error("No refresh grant");
  const expires = date(t.expires_in),
    until = t.refresh_token_expires_in
      ? date(t.refresh_token_expires_in)
      : prior?.refresh_token_expires_at || null;
  const saved = await db()
    .from("ebay_oauth_credentials")
    .upsert({
      environment,
      ebay_user_id: seller,
      access_token_encrypted: seal(
        c.tokenEncryptionKey,
        environment + ":access",
        t.access_token,
      ),
      refresh_token_encrypted: refresh,
      access_token_expires_at: expires,
      refresh_token_expires_at: until,
    });
  if (saved.error) throw Error("Storage failed");
  const status = await db()
    .from("ebay_connection_status")
    .update({
      is_connected: true,
      ebay_seller_username: seller,
      token_expires_at: expires,
      refresh_token_expires_at: until,
      last_connected_at: prior ? undefined : date(),
      last_error: null,
    })
    .eq("environment", environment);
  if (status.error) throw Error("Status unavailable");
  return t.access_token;
}
export async function complete(code: string) {
  const c = config();
  if (!code || code.length > 4096) throw Error("Invalid code");
  await exchange(c, {
    grant_type: "authorization_code",
    code,
    redirect_uri: c.ruName,
  });
}
export async function token(c: ReturnType<typeof config>) {
  const { data } = await db()
    .from("ebay_oauth_credentials")
    .select("*")
    .eq("environment", c.environment)
    .eq("ebay_user_id", c.seller)
    .single();
  if (!data || data.encryption_key_version !== 1)
    throw Error("Consent required");
  if (Date.parse(data.access_token_expires_at) > Date.now() + 120000)
    return open(
      c.tokenEncryptionKey,
      c.environment + ":access",
      data.access_token_encrypted,
    );
  if (
    data.refresh_token_expires_at &&
    Date.parse(data.refresh_token_expires_at) < Date.now()
  )
    throw Error("Reconnect seller");
  return exchange(
    c,
    {
      grant_type: "refresh_token",
      refresh_token: open(
        c.tokenEncryptionKey,
        c.environment + ":refresh",
        data.refresh_token_encrypted,
      ),
      scope,
    },
    data,
  );
}
