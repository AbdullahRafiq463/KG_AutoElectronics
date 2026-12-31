# KG Auto Electronics · 30 December 2026

**Review build. Public launch is pending.** The source baseline is GitHub main at 282a9496413f25acfa41448f3f8aa00cd4ba4882. Local verification used the imported Next.js routes and their source dependencies. Static media and unrelated repository files remain in the GitHub base tree.

## Oldham site and owner access

The business owner confirmed the GitHub version of the company details. Restored the original header, homepage trust sections, testimonials, contact map, delivery address, privacy contact, email address block and AutoRepair metadata. The original contact card shows Saturday until 18:00 and the original structured data says 14:00. Both are preserved pending a specific correction.

The verified Auth account now has one active owner profile. An authenticated database check confirmed self-read, denial of role edits and denial of OAuth credential reads. The temporary bootstrap has been removed. Browser checks cover the restored address, hours, map source and testimonials at both widths.

## Database

Applied through Supabase to rslsskcftspkmtncbual, PostgreSQL 17.12, after a rollback rehearsal on an empty public schema. The rehearsal caught a generated-column foreign key issue. The revision uses a checked production-only environment for enquiry references. The two files were renamed to match the recorded remote versions. Do not replay them on this project.

| Remote version | Outcome |
| --- | --- |
| 20261230080234 | Tables, indexes, invoker view, RLS, shared rate limits and default privilege revocations |
| 20261230080242 | Role grants, catalogue and admin policies, private enquiry bucket and object access |

Verified 11 RLS tables, 11 policies across public and storage, 36 public indexes, security-invoker view and private bucket. The 5 MiB bucket permits JPEG, PNG and PDF. The form imposes a stricter combined 4 MB cap. The security advisor reported two informational findings for the service-only token and rate tables with no client policy. Generated schema is in lib/types/supabase.generated.ts.

The rollback tests used equal Sandbox and production IDs, denied Sandbox publication, checked public queries and rejected access to customer records, source payload and tokens. The service role inserted a synthetic enquiry. A non-admin could neither read nor update it. The shared limiter denied its second attempt. No test enquiry remained. Run tests/access.sql only inside BEGIN and ROLLBACK on an empty isolated catalogue. tests/enquiry-rls.sql includes its own rollback.

## Implementation and verification

- The enquiry API now validates request size, files, vehicle details and OEM number, checks service identity against the production view, rate limits by keyed fingerprints and persists before reporting success. Interrupted uploads preserve the enquiry and warn both the customer and workshop. It records business notification status and supports retries. Customer acknowledgements are optional and best effort. Provider acceptance does not guarantee inbox delivery.
- The admin dashboard includes server-verified sessions, an active profile check, search, status, notes, attachment downloads and owner-only seller consent. Seller invitations expire in ten minutes. The seller never receives admin access. Simulated consent tests cover expiry, replay, seller identity, refresh and revocation.
- The Trading API worker uses read calls only. It checks seller, stage and listing identity, parses XML without DTDs, sanitises markup and retains no raw response. Each call processes up to eight items. A unique running log prevents overlapping runs per stage. A complete second manifest must agree before any retirement. Empty, incomplete, duplicate and changed manifests fail closed. A large removal requires investigation.
- The production catalogue, sitemap, direct enquiries, seller authorisation and analytics each have separate switches. Existing presentation data remains until real reconciliation. Review the static content, including ratings, prices, timelines, warranty text, legal names and address discrepancies, before launch.
- Local checks include npm test (22 cases), TypeScript, ESLint, production compilation, and browser tests at 390 and 1440 CSS pixels. The browser harness runs with synthetic Supabase responses, no outbound email and media blocked. It checks interrupted uploads, form success, OEM persistence, skipped mail, invalid payload, private endpoints, sitemap and horizontal overflow. It does not measure real image performance or verify provider delivery.

## Remaining release gates

1. The Vercel main deployment now has Supabase settings and Sandbox mode. Verified owner sign-in, reload, dashboard counts, private route denials and server-side validation of an empty enquiry. The review team uses Hobby. Resolve commercial hosting before launch (https://vercel.com/legal/terms). Check public signup settings, MFA, administrator recovery, backups and scoped access with the project owner.
2. Verify Sandbox consent, decline, replay denial, refresh, revocation, pagination, duplicate imports, failure recovery, image formats, variations and actual compatibility. Validate call budgets, duration and hosting plan. Extend incremental detail refresh, retention cleanup, cleanup of interrupted uploads and sync alerts before production. Current sync fetches every detail once per full cycle. Invalid URLs, inactive listings and non-UK items are skipped and reported. A cycle with exclusions fails without retiring listings. Seller or item identity mismatch aborts the batch. Keep imports off until these paths are verified.
3. Obtain written clarification for eBay content display, enquiry links, retention of historical data, indexing and account deletion obligations. Retiring a listing currently hides it without purging all stored data. This is a production blocker. Keep the independent workshop enquiry path separate from eBay content.
4. Resolve business information and legal claims. Check UK customer data transfers, processor terms, retention periods, analytics consent, and privacy wording. Supabase reports ap-southeast-1. Use the confirmed Oldham details from the repository. The old domain lists Birmingham. Never send a parcel without direct confirmation.
5. Check controlled mail delivery and enquiry updates in the signed-in dashboard, private downloads, real uploads and cleanup. Complete mobile visual checks with assets, Lighthouse, redirects, Search Console and GA4 verification. Confirm existing DNS and MX records, backup, rollback and explicit cutover approval before touching the permanent domain. Test one approved live enquiry after cutover.
