# KG Auto Electronics operations

## Private configuration

Use the Vercel project settings under Environment Variables for the deployment being reviewed. Set the same names in an ignored .env.local for local development. Keep secrets out of chat, Git, screenshots, issue reports and client variables. Redeploy after a change. Do not grant untrusted preview branches access to production credentials.

| Variable | Source and purpose |
| --- | --- |
| NEXT_PUBLIC_SITE_URL | Exact HTTPS origin without a trailing slash. Use https://kgautoelectronics.vercel.app only if reviewing that alias. Origin checks and callbacks depend on it. |
| NEXT_PUBLIC_SUPABASE_URL | https://rslsskcftspkmtncbual.supabase.co |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Supabase project settings → API Keys → publishable key for browser and session requests |
| SUPABASE_SERVICE_ROLE_KEY | Supabase project settings → API Keys → server secret or legacy service role key. Server only. Use separate projects for untrusted environments. |
| KG_INITIAL_OWNER_EMAIL and KG_INITIAL_OWNER_ID | Temporary, server only. Set to the approved owner's verified Supabase Auth email and matching UUID. |
| RESEND_API_KEY | Resend dashboard → API Keys → sending key scoped to the verified sender domain |
| EMAIL_FROM | Mailbox on that verified domain. Verify SPF and DKIM before testing. |
| ENQUIRY_NOTIFICATION_EMAIL | Business inbox, default kgautoelectronics@gmail.com |
| ENABLE_CUSTOMER_EMAIL | Set true only after checking acknowledgement copy and controlled delivery. |
| CRON_SECRET | Independent random secret, 32 bytes or more. A trusted worker sends it as a bearer token to GET /api/jobs. |
| EBAY_ENV | sandbox for the first tests |
| EBAY_SANDBOX_CLIENT_ID | App ID from eBay Developer Portal → Application Keys → Sandbox |
| EBAY_SANDBOX_CLIENT_SECRET | Cert ID from the same keyset for the server-side token grant |
| EBAY_SANDBOX_DEV_ID | Dev ID from the keyset. Required by the current configuration validator, not sent in the OAuth grant. |
| EBAY_SANDBOX_RUNAME | User Tokens → Get a Token from eBay via Your Application → OAuth redirect name. Use the RuName, not a URL. |
| EBAY_SANDBOX_SELLER_ID | Exact test seller ID returned by Trading GetUser. Account mismatch blocks storage. |
| EBAY_OAUTH_STATE_SECRET | Separate random server secret, 32 bytes or more, to bind one-time states |
| EBAY_TOKEN_ENCRYPTION_KEY | Independent random 32-byte key encoded as 64 hex characters. Keep a secure recovery copy. |
| GOOGLE_SITE_VERIFICATION | Search Console HTML tag verification value after confirming domain control |
| GA_MEASUREMENT_ID and GA_API_SECRET | GA4 web stream and Measurement Protocol secret. Keep NEXT_PUBLIC_METRICS_ENABLED off until consent and DebugView tests pass. |

Generate each random value independently with a secure password manager or openssl rand -hex 32. Never reuse an API key as a vault key.

## First owner

1. In Supabase Authentication → Users create the designated account through a trusted private flow. Verify mailbox control, set a strong private password and confirm the exact user ID. Check signup restrictions and MFA before admitting real enquiries.
2. Set both temporary owner variables. After redeploying, sign in at /admin. The server requires a matching Auth user ID and verified address, and an empty profile table. It never accepts a role from the browser.
3. Confirm the owner profile, remove the two bootstrap variables and redeploy. Test a different unauthorised user. Never share the owner login with a seller.

## Sandbox eBay

Use the following only after the corresponding HTTPS endpoints are deployed. The origin must match the deployment and the registered RuName.

| Developer Portal setting | Review value |
| --- | --- |
| Auth Accepted URL | https://kgautoelectronics.vercel.app/api/ebay/oauth/callback |
| Auth Declined URL | https://kgautoelectronics.vercel.app/api/ebay/oauth/declined |
| Privacy URL | https://kgautoelectronics.vercel.app/privacy-policy |
| Application branding | KG Auto Electronics – Seller catalogue connection |
| Grant and requested scope | OAuth authorization code, https://api.ebay.com/oauth/api_scope |

Confirm the scope on the application's keyset. Trading may require a broad user token. The worker calls only GetUser, GetMyeBaySelling and GetItem with UK site ID 3. Read-only behaviour is enforced by application code. Check the grant wording on eBay before granting consent.

Use a UK Sandbox test user, create a test listing in Sandbox Seller Hub and include a specific part number. Select Authorise on eBay in the dashboard. Check rejection of a wrong seller, replay and cancellation before running batches. Empty inventory intentionally stops reconciliation. For 450 items a full cycle requires about 57 batches, 450 detail calls and two active-list scans, plus identity and retry calls. Measure actual latency and quota first. No schedule or paid plan is activated. A two-minute interval would take roughly 114 minutes per cycle before failures. The worker pauses scheduled sync for two hours after success. Verify that the hosting plan supports this cadence and commercial use. A daily schedule is insufficient for the six-hour display limit.

## UK seller instructions

After Sandbox verification and production clearance, the website owner generates a private seller link from /admin and sends it directly to the seller. Use the link within ten minutes. Check the site address, choose Continue to eBay, sign in only on eBay and review the named app and permissions. Approve only the expected business account. Close the tab when the confirmation appears. If it expires, request a fresh link. Never forward your password, codes or callback URL.

## Release controls and recovery

- Leave EBAY_PRODUCTION_AUTH_APPROVED, EBAY_IMPORT_APPROVED, EBAY_DISPLAY_APPROVED, EBAY_ENQUIRIES_APPROVED, EBAY_INDEX_APPROVED, EBAY_SYNC_ENABLED, BUSINESS_CLAIMS_VERIFIED and SITE_INDEXABLE unset by default. A switch activates only with the literal value true. Set the corresponding EBAY_PRODUCTION_* keyset independently. Separate seller approval from display and licensing approval.
- Confirm [eBay licensing](https://developer.ebay.com/join/api-license-agreement), [account deletion](https://developer.ebay.com/marketplace-account-deletion), [API call limits](https://developer.ebay.com/develop/get-started/api-call-limits) and [hosting limits](https://vercel.com/docs/cron-jobs/usage-and-pricing). Do not assume an exemption. If direct enquiries are not allowed, keep an isolated eBay-only display linking back to eBay and independently authored workshop enquiries.
- Keep the worker disabled on repeated failures. Inspect admin history, correct identity or quota problems, and resume one batch. Never force missing records inactive after a partial run. Confirm stable manifests and enforce content deletion rules before production.
- For email failures check the business mailbox, provider events and reference first. Failed notifications with retry times are retried by the job endpoint, up to five attempts. Only manually retry after checking for duplicates. Inspect incomplete attachment records and reconcile private objects before any manual cleanup.
- Rotate secrets individually. Revoke old tokens, disable workers, rotate the vault key and reconnect the authorised seller before resuming. Restrict logs to status, duration and counts. Redact callback query parameters, customer fields and signed links.
- Verify backup availability and restoration on an isolated project. Roll back application code via the last known good Vercel deployment. Preserve the database and customer enquiries. Never reset the application schema to undo a frontend change. Preserve MX, SPF, DKIM, DMARC and existing DNS records during any separately approved cutover.
- Local checks use npm ci, npm test, npm run lint, npm run build and CHROMIUM_PATH pointing to Chromium when running node tests/smoke.mjs. Run smoke tests on a clean build without real credentials. It uses synthetic responses and blocks media.
