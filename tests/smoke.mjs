import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
let saved, notification, limitMode = "allow", authCalls = 0;
const events = [];
const api = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const path = req.url.split("?")[0];
  res.setHeader("Content-Type", "application/json");
  if (path.endsWith("consume_enquiry_limit")) {
    if (limitMode === "failure") {
      res.statusCode = 403;
      return res.end(JSON.stringify({ message: "private fixture error" }));
    }
    return res.end(JSON.stringify(limitMode === "allow"));
  }
  if (path.startsWith("/auth/v1/token")) authCalls++;
  if (path === "/rest/v1/enquiry_attachments") {
    events.push("metadata");
    saved.enquiry_attachments = JSON.parse(raw);
    return res.end("[]");
  }
  if (path.startsWith("/storage/v1/object/")) {
    events.push("upload");
    res.statusCode = 503;
    return res.end(JSON.stringify({ message: "Simulated interruption" }));
  }
  if (path === "/rest/v1/enquiries") {
    if (req.method === "DELETE") events.push("deleted");

    if (req.method === "POST")
      saved = {
        ...JSON.parse(raw),
        id: crypto.randomUUID(),
        notification_attempts: 0,
        enquiry_attachments: [],
      };
    if (req.method === "PATCH") {
      notification = JSON.parse(raw);
      return res.end("[]");
    }
    return res.end(JSON.stringify(saved));
  }
  res.statusCode = 404;
  res.end("{}");
});
await new Promise((resolve) => api.listen(3943, "127.0.0.1", resolve));
const base = "http://127.0.0.1:3942";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3942"],
  {
    env: {
      PATH: process.env.PATH,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_SITE_URL: base,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3943",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
      SUPABASE_SERVICE_ROLE_KEY: "fixture",
      CRON_SECRET: "fixture-secret-for-local-tests",
    },
    stdio: ["ignore", "ignore", "inherit"],
  },
);
let browser;
try {
  for (let i = 0; i < 70; i++) {
    if (await fetch(base + "/robots.txt").catch(() => null)) break;
    await sleep(200);
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  for (const [path, expected] of [
    ["/api/ebay/status", 403],
    ["/api/jobs", 401],
    ["/admin/file/fake", 404],
    ["/admin", 200],
    ["/robots.txt", 200],
    ["/sitemap.xml", 200],
  ]) {
    const r = await fetch(base + path);
    assert.equal(r.status, expected, path);
    if (path === "/admin") assert.match(await r.text(), /Workshop sign in/);
    if (path === "/sitemap.xml")
      assert.doesNotMatch(await r.text(), /repair-|admin/);
  }
  for (const path of ["/api/ebay/sync", "/api/ebay/connect"])
    assert.equal((await fetch(base + path, { method: "POST" })).status, 403);
  const invalid = await fetch(base + "/api/enquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(invalid.status, 400);
  assert.ok(!saved);
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    await page.route("**/*", (route) =>
      route.request().url().startsWith(base) &&
      !["image", "media"].includes(route.request().resourceType())
        ? route.continue()
        : route.abort(),
    );
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (width === 390) {
      for (const [mode, message] of [
        ["deny", "Wait ten minutes"],
        ["failure", "temporarily unavailable"],
      ]) {
        limitMode = mode;
        await page.goto(base + "/admin", { waitUntil: "networkidle" });
        await page.getByLabel("Email", { exact: true }).fill("fixture@example.invalid");
        await page.getByLabel("Password", { exact: true }).fill("local-fixture");
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await page.getByText(message, { exact: false }).waitFor({timeout: 7000});
        assert.equal(authCalls, 0);
        assert.doesNotMatch(await page.content(), /private fixture error/);
      }
      limitMode = "allow";
    }
    for (const path of ["/services", "/"]) {
      const response = await page.goto(base + path, {
        waitUntil: "networkidle",
        timeout: 45000,
      });
      assert.equal(response.status(), 200);
      const info = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        domMs:
          performance.getEntriesByType("navigation")[0]
            .domContentLoadedEventEnd,
      }));
      console.log(path, width, info);
      assert.equal(info.overflow, 0);
    }
    const contact = await page.locator("#contact").textContent();
    assert.match(contact, /18 Halliwell Avenue Oldham, OL8 3DL/);
    assert.match(contact, /09:00 - 18:00/);
    assert.equal(await page.locator("#testimonials").count(), 1);
    assert.match(
      await page.locator("header").first().textContent(),
      /100% Positive eBay Feedback/,
    );
    assert.match(
      await page.locator("#contact iframe").getAttribute("src"),
      /18%20Halliwell%20Avenue%20Oldham/,
    );
    {
      for (const [id, value] of Object.entries({
        customer_name: "Test Driver",
        email: "test@example.invalid",
        phone: "07000000000",
        vehicle_make: "Example",
        vehicle_model: "Fixture",
        fault_description: "Instrument panel is blank",
      }))
        await page.locator("#" + id).fill(value);
      await page.locator('[name="oem_part_number"]').fill("ABC123");
      if (width === 1440)
        await page
          .locator("#enquiry_attachments")
          .setInputFiles({
            name: "test.png",
            mimeType: "image/png",
            buffer: Buffer.from("89504e470d0a1a0a00000000", "hex"),
          });
      const pending = page.waitForResponse(
        (r) => r.url().endsWith("/api/enquiries"),
        { timeout: 12000 },
      );
      await page
        .locator("#booking form")
        .evaluate((form) => form.requestSubmit());
      const response = await pending;
      assert.equal(response.status(), 201, await response.text());
      const result = await response.json();
      assert.equal(result.attachmentsReady, width === 390);
      if (width === 1440) {
        assert.deepEqual(events, ["metadata", "upload"]);
        await page
          .getByText(/could not confirm all the attachments/)
          .waitFor({ timeout: 6000 });
      }
      assert.equal(saved.oem_part_number, "ABC123");
      assert.equal(notification.email_notification_status, "skipped");
      await page
        .getByText("Reference: " + saved.reference_number, { exact: false })
        .first()
        .waitFor({ timeout: 6000 });
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Smoke passed with local Supabase stub and media blocked");
} finally {
  await browser?.close();
  server.kill();
  api.close();
}
