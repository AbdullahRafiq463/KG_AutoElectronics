import test from "node:test";
import assert from "node:assert/strict";
import { operationsReadiness } from "../lib/config/operations";

test("admin actions require setup, seller consent and separate production approval", () => {
  const previous = process.env;
  try {
    process.env = { NODE_ENV: "test", EBAY_ENV: "sandbox" };
    assert.deepEqual(operationsReadiness(true), {
      ebay: false, manual: false, mail: false, jobs: false,
    });
    Object.assign(process.env, {
      EBAY_ENV: "production",
      EBAY_PRODUCTION_CLIENT_ID: "test",
      EBAY_PRODUCTION_CLIENT_SECRET: "test",
      EBAY_PRODUCTION_DEV_ID: "test",
      EBAY_PRODUCTION_RUNAME: "test",
      EBAY_PRODUCTION_SELLER_ID: "test",
      EBAY_OAUTH_STATE_SECRET: "s".repeat(32),
      EBAY_TOKEN_ENCRYPTION_KEY: "a".repeat(64),
      CRON_SECRET: "c".repeat(32),
      RESEND_API_KEY: "fixture",
      EMAIL_FROM: "test@example.invalid",
    });
    assert.equal(operationsReadiness(true).ebay, false);
    process.env.EBAY_PRODUCTION_AUTH_APPROVED = "true";
    assert.equal(operationsReadiness(true).manual, false);
    process.env.EBAY_IMPORT_APPROVED = "true";
    assert.equal(operationsReadiness(false).manual, false);
    assert.deepEqual(operationsReadiness(true), {
      ebay: true, manual: true, mail: true, jobs: true,
    });
  } finally {
    process.env = previous;
  }
});
