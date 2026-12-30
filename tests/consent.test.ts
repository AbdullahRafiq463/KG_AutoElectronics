import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { begin, consume, complete, config, token } from "../lib/ebay/auth";

test("Sandbox consent, one-use state, account binding, encrypted refresh and revocation (synthetic API)", async (t) => {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "https://fixture.invalid",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
    SUPABASE_SERVICE_ROLE_KEY: "fixture",
    EBAY_ENV: "sandbox",
    EBAY_SANDBOX_CLIENT_ID: "fixture",
    EBAY_SANDBOX_CLIENT_SECRET: "fixture",
    EBAY_SANDBOX_DEV_ID: "fixture",
    EBAY_SANDBOX_RUNAME: "sample-runame",
    EBAY_SANDBOX_SELLER_ID: "seller",
    EBAY_OAUTH_STATE_SECRET: randomBytes(32).toString("hex"),
    EBAY_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
  });
  let digest: string | null = null,
    deadline = 0,
    seller = "other",
    revoked = false,
    connected = false;
  let record: Record<string, unknown> | undefined;
  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init),
        u = new URL(req.url);
      if (u.hostname === "fixture.invalid") {
        if (u.pathname.endsWith("/ebay_connection_status")) {
          const body = await req.json();
          if (body.state_digest === null) {
            if (
              !digest ||
              u.searchParams.get("state_digest") !== "eq." + digest ||
              Date.parse(u.searchParams.get("state_deadline")!.slice(3)) >=
                deadline
            )
              return Response.json({ message: "No match" }, { status: 406 });
            digest = null;
          } else if (body.state_digest) {
            digest = body.state_digest;
            deadline = Date.parse(body.state_deadline);
          }
          if (typeof body.is_connected === "boolean")
            connected = body.is_connected;
          return Response.json({ environment: "sandbox" });
        }
        assert.ok(u.pathname.endsWith("/ebay_oauth_credentials"));
        if (req.method === "POST") record = await req.json();
        return Response.json({
          ...record,
          encryption_key_version: 1,
          access_token_expires_at: "2020-01-01T00:00:00Z",
        });
      }
      assert.equal(u.hostname, "api.sandbox.ebay.com");
      if (u.pathname === "/identity/v1/oauth2/token") {
        const parameters = new URLSearchParams(await req.text());
        if (parameters.get("grant_type") === "refresh_token") {
          assert.equal(parameters.get("refresh_token"), "refresh-example");
          if (revoked)
            return Response.json({ error: "invalid_grant" }, { status: 400 });
          return Response.json({
            access_token: "new-example",
            expires_in: 3600,
          });
        }
        assert.equal(parameters.get("redirect_uri"), "sample-runame");
        return Response.json({
          access_token: "access-example",
          refresh_token: "refresh-example",
          expires_in: 3600,
          refresh_token_expires_in: 86400,
        });
      }
      assert.equal(req.headers.get("X-EBAY-API-CALL-NAME"), "GetUser");
      return new Response(
        "<GetUserResponse><Ack>Success</Ack><User><UserID>" +
          seller +
          "</UserID></User></GetUserResponse>",
      );
    },
  );
  const invite = await begin("invite");
  assert.equal(new URL(invite.url).hostname, "auth.sandbox.ebay.com");
  assert.notEqual(digest, invite.state);
  await assert.rejects(consume(invite.state, "owner"));
  await consume(invite.state, "invite");
  await assert.rejects(consume(invite.state, "invite"));
  const expired = await begin();
  deadline = 1;
  await assert.rejects(consume(expired.state));
  await assert.rejects(complete("fixture"));
  assert.equal(record, undefined);
  seller = "seller";
  await complete("fixture");
  assert.ok(connected);
  assert.doesNotMatch(JSON.stringify(record), /access-example|refresh-example/);
  assert.equal(await token(config()), "new-example");
  revoked = true;
  await assert.rejects(token(config()));
  assert.equal(connected, false);
});
