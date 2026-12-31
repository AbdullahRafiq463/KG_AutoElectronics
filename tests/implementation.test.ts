import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { listingURL, approvedImage } from "../lib/services/publish-eligibility";
import { sanitizeEbayHtml } from "../lib/security/sanitize-html";
import { parseXML } from "../lib/ebay/trading";
import { normalizeBatch, normalize, validManifest } from "../lib/ebay/normalize";
import { open, seal } from "../lib/ebay/vault";
import { validateUploadedAttachment } from "../lib/security/file-validation";
import { boundedBody } from "../lib/security/body";
import { enquirySubmissionSchema } from "../lib/enquiries/schema";
const id = "123456789012",
  url = "https://www.ebay.co.uk/itm/" + id;
test("canonical URL", () =>
  assert.equal(listingURL(url + "?a=1", "production", id), url));
for (const raw of [
  url + "0",
  url.replace("https", "http"),
  url.replace("www", "x@www"),
  url.replace("uk", "uk.bad"),
  url.replace("itm", "usr"),
  url.replace("www", "www.sandbox"),
  url + "?%xx",
  url.replace("itm", "../itm"),
])
  test("deny " + raw, () =>
    assert.equal(listingURL(raw, "production", id), null),
  );
test("image source allowlist", () => {
  const good = "https://i.ebayimg.com/images/g/test/s-l500.jpg";
  assert.ok(approvedImage(good));
  for (const bad of [
    good + ".svg",
    good + "?a=x",
    good.replace(".com", ".com.evil"),
  ])
    assert.ok(!approvedImage(bad));
});
test("remove unsafe markup", () =>
  assert.equal(
    sanitizeEbayHtml(
      '<p onclick="bad">Text</p><form>bad</form><script>bad</script><img src="bad"><a href="https://bad">safe</a>',
    ),
    "<p>Text</p>safe",
  ));
test("reject DTD", () =>
  assert.throws(() => parseXML("<!DOCTYPE data><data/>")));
test("reject broken XML", () => assert.throws(() => parseXML("<data>")));
test("fail closed on incomplete, duplicate and empty lists", () => {
  assert.ok(validManifest([id], 1));
  for (const [a, n] of [
    [[id, id], 2],
    [[], 0],
    [[id], 2],
  ] as const)
    assert.ok(!validManifest([...a], n));
});
test("seller and environment isolation", () => {
  const xml = parseXML(
    "<Item><Site>UK</Site><Title>Repair</Title><ItemID>" +
      id +
      "</ItemID><Seller><UserID>tester</UserID></Seller><SellingStatus><ListingStatus>Active</ListingStatus></SellingStatus><ListingDetails><ViewItemURL>" +
      url.replace("www", "www.sandbox") +
      "</ViewItemURL></ListingDetails><Description><![CDATA[<p>hello</p>]]></Description></Item>",
  );
  const item = normalize(xml, id, "sandbox", "tester");
  assert.equal(item.is_published, false);
  assert.equal(item.description_text, "hello");
  assert.equal(item.price_amount, null);
  assert.throws(() => normalize(xml, id, "sandbox", "other"));
  assert.throws(() => normalize(xml, id, "production", "tester"));
});
test("token round trip and environment binding", () => {
  const key = randomBytes(32).toString("hex"),
    cipher = seal(key, "sandbox:access", "example");
  assert.equal(open(key, "sandbox:access", cipher), "example");
  assert.throws(() => open(key, "production:access", cipher));
});
test("reject oversized stream", () =>
  assert.rejects(
    boundedBody(
      new Request("https://example.invalid", {
        method: "POST",
        body: new Uint8Array(4200001),
      }),
    ),
  ));
test("reject incorrect file signature", () =>
  assert.rejects(
    validateUploadedAttachment(
      new File(["not an image"], "a.jpg", { type: "image/jpeg" }),
    ),
  ));
test("enquiry validation", () => {
  const data = {
    customer_name: "Test",
    email: "test@example.invalid",
    phone: "07000000000",
    vehicle_make: "Test",
    vehicle_model: "Model",
    fault_description: "No signal from module",
    preferred_contact_method: "phone",
  };
  assert.ok(enquirySubmissionSchema.safeParse(data).success);
  assert.ok(
    !enquirySubmissionSchema.safeParse({ ...data, vehicle_year: "9999" })
      .success,
  );
});

test("invalid detail is isolated but a seller mismatch stops the batch", () => {
  const detail = (key: string, link: string, seller = "tester") => ({
    id: key,
    item: parseXML(`<Item><Site>UK</Site><Title>Repair</Title><ItemID>${key}</ItemID>
      <Seller><UserID>${seller}</UserID></Seller>
      <SellingStatus><ListingStatus>Active</ListingStatus></SellingStatus>
      <ListingDetails><ViewItemURL>${link}</ViewItemURL></ListingDetails></Item>`),
  });
  const invalid = detail("123456789013", "https://example.invalid/");
  const good = detail(id, url);
  const batch = normalizeBatch([invalid, good], "production", "tester");
  assert.deepEqual(batch.rejected, [invalid.id]);
  assert.deepEqual(batch.rows.map(row => row.ebay_item_id), [id]);
  assert.throws(() => normalizeBatch([good, detail(id, url, "wrong")], "production", "tester"));
});
