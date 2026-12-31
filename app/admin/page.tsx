import { operationsReadiness } from "@/lib/config/operations";
import InviteSeller from "./InviteSeller";
import { getAdminSession } from "@/lib/auth/admin";
import { getEbayEnvironment } from "@/lib/config/server-env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { login, logout, save, retry } from "./actions";
import { connection } from "next/server";
import Link from "next/link";
export const metadata = {
  title: "Workshop operations",
  robots: { index: false, follow: false },
};
const states = [
  "new",
  "reviewing",
  "awaiting_customer",
  "in_progress",
  "completed",
  "cancelled",
];
const style =
  "mx-auto max-w-6xl p-5 md:p-10 space-y-6 [&_input]:bg-neutral-900 [&_select]:bg-neutral-900 [&_textarea]:bg-neutral-900 [&_input]:p-3 [&_select]:p-3 [&_textarea]:p-3 [&_button]:p-3 [&_button]:rounded-lg [&_button]:bg-red-700 [&_button]:cursor-pointer [&_a]:underline";
export default async function Operations({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    page?: string;
    error?: string;
    ebay?: string;
    sync?: string;
  }>;
}) {
  await connection();
  const params = await searchParams;
  const session = await getAdminSession().catch(() => undefined);
  if (session === undefined || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    return (
      <main className={style}>
        <h1>Workshop sign in</h1>
        <p>
          Administrator access is unavailable. Check the Supabase configuration.
        </p>
      </main>
    );
  if (!session)
    return (
      <main className={style}>
        <form action={login} className="mx-auto grid max-w-sm gap-4 mt-28">
          <h1 className="text-3xl font-heading">Workshop sign in</h1>
          <input
            required
            type="email"
            name="email"
            aria-label="Email"
            autoComplete="username"
            placeholder="Email"
          />
          <input
            required
            type="password"
            name="password"
            autoComplete="current-password"
            aria-label="Password"
            placeholder="Password"
          />
          {params.error && (
            <p role="alert">
              {params.error === "limited"
                ? "Too many sign-in attempts. Wait ten minutes and try again."
                : params.error === "unavailable"
                  ? "Sign-in is temporarily unavailable. Try again later."
                  : "Sign in failed. Check your access."}
            </p>
          )}
          <button>Sign in</button>
        </form>
      </main>
    );
  const sb = await createSupabaseServerClient(),
    environment = getEbayEnvironment();
  const q = (params.q || "")
      .replace(/[^a-zA-Z0-9 @.-]/g, "")
      .trim()
      .slice(0, 60),
    status = states.includes(params.status || "") ? params.status : "";
  const page = Math.min(9999, Math.max(1, parseInt(params.page || "1") || 1)),
    start = (page - 1) * 20;
  let request = sb
    .from("enquiries")
    .select("*,enquiry_attachments(id,original_filename)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(start, start + 19);
  if (status) request = request.eq("enquiry_status", status);
  if (q)
    request = request.or(
      [
        "reference_number",
        "email",
        "customer_name",
        "vehicle_registration",
        "phone",
        "oem_part_number",
      ]
        .map((k) => k + '.ilike."%' + q + '%"')
        .join(","),
    );
  const count = (s: string) =>
    sb
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .eq("enquiry_status", s);
  const [rows, fresh, active, listings, account, logs] = await Promise.all([
    request,
    count("new"),
    count("in_progress"),
    sb.from("public_services").select("id", { count: "exact", head: true }),
    sb
      .from("ebay_connection_status")
      .select(
        "is_connected,ebay_seller_username,last_successful_sync_at,last_error",
      )
      .eq("environment", environment)
      .single(),
    sb
      .from("ebay_sync_logs")
      .select("id,started_at,status,records_received,error_summary")
      .eq("environment", environment)
      .order("started_at", { ascending: false })
      .limit(8),
  ]);
  if ([rows, fresh, active, listings, account, logs].some((r) => r.error))
    throw Error("Operations data unavailable");
  const connected = account.data?.is_connected === true;
  const ready = operationsReadiness(connected);
  const syncMessage = new Map([
    ["partial", "Batch saved. Run the next batch to continue."],
    ["success", "Reconciliation complete."],
    ["backoff", "The worker is waiting before retrying. Check the latest sync log."],
    ["failed", "Some listings were rejected. Review the sync history."],
  ]).get(params.sync || "");
  const link = (p: number) =>
    "/admin?" +
    new URLSearchParams({ q, status: status || "", page: String(p) });
  return (
    <main className={style}>
      <header className="flex justify-between">
        <h1 className="text-3xl font-heading">Workshop operations</h1>
        <form action={logout}>
          <button>Sign out</button>
        </form>
      </header>
      <section className="grid grid-cols-3 gap-2 text-sm sm:text-base">
        {[
          ["New", fresh.count],
          ["In progress", active.count],
          ["Published", listings.count],
        ].map(([label, n]) => (
          <div key={label} className="bg-neutral-900 rounded-xl p-2 sm:p-4">
            {label}
            <strong className="block text-3xl">{n}</strong>
          </div>
        ))}
      </section>
      {!ready.mail && (
        <p className="rounded-xl border border-amber-400/30 p-4 text-amber-200">
          Email notifications are off. Check new enquiries here until a sending
          key and verified sender are configured.
        </p>
      )}
      {params.ebay === "declined" && <p role="status">Seller consent declined.</p>}
      {params.ebay === "failed" && <p role="alert">Connection failed. Check the seller account and start a fresh authorisation.</p>}
      {syncMessage && <p role="status">{syncMessage}</p>}
      <details className="border border-white/20 p-4 rounded-xl break-words">

        <summary>
          eBay · {environment} ·{" "}
          {account.data?.is_connected
            ? account.data.ebay_seller_username
            : ready.ebay ? "Connect seller" : "Setup required"}
        </summary>
        <p>
          Last successful sync {account.data?.last_successful_sync_at || "—"}{" "}
          {account.data?.last_error}
        </p>
        {!ready.ebay ? (
          <p>Configure the {environment} application, seller ID and OAuth secrets in Vercel before connecting.</p>
        ) : !connected ? (
          <p>Authorise the expected seller account or create a private seller link.</p>
        ) : !ready.manual ? (
          <p>Production imports are awaiting approval.</p>
        ) : null}
        {!ready.jobs && <p>Scheduled jobs are off. No worker secret is configured.</p>}
        <div className="flex flex-wrap gap-4 my-3">
          {ready.ebay && session.profile.role === "owner" && (
            <>
              <InviteSeller />
              <form action="/api/ebay/connect" method="post">
                <button>Authorise on eBay</button>
              </form>
            </>
          )}
          {ready.manual && <form action="/api/ebay/sync" method="post">
            <button>Run next batch</button>
          </form>}
        </div>
        {logs.data?.map((l) => (
          <p key={l.id}>
            {l.started_at} · {l.status} · {l.records_received} received{" "}
            {l.error_summary}
          </p>
        ))}
      </details>
      <form className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Reference, name or part"
          aria-label="Search"
        />
        <select name="status" defaultValue={status} aria-label="Status">
          <option value="">All statuses</option>
          {states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button>Search</button>
      </form>
      <p>{rows.count} enquiries</p>
      {!rows.count && (q || status) && <Link href="/admin">Clear filters</Link>}
      {rows.data?.map((r) => (
        <details
          className="border-t border-white/20 py-4 break-words"
          key={r.id}
        >
          <summary className="cursor-pointer">
            {r.reference_number} · {r.customer_name} · {r.vehicle_make}{" "}
            {r.vehicle_model} · {r.enquiry_status}
          </summary>
          <div className="grid gap-3 pt-4">
            <p>
              {r.created_at} · {r.vehicle_year} {r.vehicle_registration} ·{" "}
              {r.service_title_snapshot} {r.ebay_item_id} {r.oem_part_number}
            </p>
            <p>{r.fault_description}</p>
            <p>
              Preferred contact {r.preferred_contact_method} {r.preferred_date}{" "}
              {r.preferred_time}
            </p>
            <p>
              <a href={"mailto:" + encodeURIComponent(r.email)}>{r.email}</a> ·{" "}
              <a href={"tel:" + r.phone}>{r.phone}</a> ·{" "}
              <a
                href={
                  "https://wa.me/" +
                  r.phone.replace(/\D/g, "").replace(/^0/, "44") +
                  "?text=" +
                  encodeURIComponent("Regarding " + r.reference_number)
                }
              >
                WhatsApp
              </a>
            </p>
            {!r.attachments_ready && (
              <p>Incomplete upload. Review before replying.</p>
            )}
            {r.attachments_ready &&
              r.enquiry_attachments.map(
                (a: { id: string; original_filename: string }) => (
                  <a key={a.id} href={"/admin/file/" + a.id}>
                    Download {a.original_filename}
                  </a>
                ),
              )}
            <form action={save} className="grid gap-2">
              <input type="hidden" name="id" value={r.id} />
              <select
                name="status"
                aria-label="Update status"
                defaultValue={r.enquiry_status}
              >
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <textarea
                name="notes"
                aria-label="Internal notes"
                placeholder="Internal notes"
                defaultValue={r.internal_notes || ""}
              />
              <button>Save changes</button>
            </form>
            <p>Notification · {r.email_notification_status}</p>
            {ready.mail && r.email_notification_status !== "sent" && (
              <form action={retry}>
                <input type="hidden" name="id" value={r.id} />
                <button>Retry notification</button>
              </form>
            )}
          </div>
        </details>
      ))}
      <nav className="flex gap-5">
        {page > 1 && <Link href={link(page - 1)}>Previous</Link>}
        {(rows.count || 0) > start + 20 && (
          <Link href={link(page + 1)}>Next</Link>
        )}
      </nav>
    </main>
  );
}
