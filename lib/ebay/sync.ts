import "server-only";
import { createSupabaseAdminClient as db } from "@/lib/supabase/admin";
import { config, token } from "./auth";
import { trading } from "./trading";
import { normalizeBatch, validManifest } from "./normalize";
import { z } from "zod";
const checkpoint = z.object({
  ids: z.array(z.string().regex(/^[1-9][0-9]{8,14}$/)),
  rejected: z.array(z.string().regex(/^[1-9][0-9]{8,14}$/)).default([]),
  next: z.number().int().nonnegative(),
  seller: z.string(),
  start: z.string().datetime(),
  after: z.number(),
});
const now = () => new Date().toISOString();
export async function sync(actor?: string) {
  const c = config(),
    environment = c.environment,
    client = db();
  if (
    environment === "production" &&
    process.env.EBAY_IMPORT_APPROVED !== "true"
  )
    throw Error("Import disabled");
  const logs = () => client.from("ebay_sync_logs");
  const previous = await logs()
    .select("metadata,status,started_at")
    .eq("environment", environment)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previous.error) throw previous.error;
  if (
    !actor &&
    previous.data?.status === "success" &&
    Date.parse(previous.data.started_at) > Date.now() - 7200000
  )
    return "current";
  const prior = checkpoint.safeParse(previous.data?.metadata);
  if (prior.success && prior.data.after > Date.now()) return "backoff";
  const stale = new Date(Date.now() - 300000).toISOString();
  const expired = await logs()
    .update({
      status: "failed",
      completed_at: now(),
      error_summary: "Worker timeout",
    })
    .eq("environment", environment)
    .eq("status", "running")
    .lt("started_at", stale);
  if (expired.error) throw expired.error;
  const run = await logs()
    .insert({
      environment,
      sync_type: actor ? "manual" : "scheduled",
      triggered_by: actor,
    })
    .select("id")
    .single();
  if (run.error) throw Error("Run unavailable");
  const update = async (values: Record<string, unknown>) => {
    const r = await logs()
      .update(values)
      .eq("id", run.data.id)
      .eq("status", "running")
      .select("id")
      .single();
    if (r.error) throw r.error;
  };
  let state =
    prior.success &&
    prior.data.seller === c.seller &&
    Date.parse(prior.data.start) > Date.now() - 10800000
      ? prior.data
      : {
          ids: [] as string[],
          next: 0,
          rejected: [] as string[],
          seller: c.seller,
          start: now(),
          after: 0,
        };
  try {
    const access = await token(c);
    const manifest = async () => {
      const ids: string[] = [];
      let total = -1,
        pages = 1;
      for (let page = 1; page <= pages; page++) {
        const result = await trading(
          c,
          access,
          "GetMyeBaySelling",
          "<ActiveList><Include>true</Include><Pagination><EntriesPerPage>100</EntriesPerPage><PageNumber>" +
            page +
            "</PageNumber></Pagination></ActiveList><SoldList><Include>false</Include></SoldList><UnsoldList><Include>false</Include></UnsoldList>",
        );
        const list = result.at("ActiveList");
        if (!list) throw Error();
        const count = Number(
            list.text("PaginationResult.TotalNumberOfEntries"),
          ),
          last = Number(list.text("PaginationResult.TotalNumberOfPages"));
        if (page === 1) {
          total = count;
          pages = last;
        }
        if (
          !Number.isSafeInteger(last) ||
          last < 1 ||
          last > 20 ||
          pages !== last ||
          total !== count
        )
          throw Error();
        ids.push(
          ...(list.at("ItemArray")?.all("Item") || []).map((n) =>
            n.text("ItemID"),
          ),
        );
      }
      if (!validManifest(ids, total)) throw Error("Incomplete or empty list");
      return ids.sort();
    };
    if (!state.ids.length) state.ids = await manifest();
    await update({ metadata: state });
    const batch = state.ids.slice(state.next, state.next + 8);
    for (let i = 0; i < batch.length; i += 4) {
      const results = await Promise.all(
        batch.slice(i, i + 4).map(async (id) => {
          const result = await trading(
            c,
            access,
            "GetItem",
            "<ItemID>" +
              id +
              "</ItemID><DetailLevel>ReturnAll</DetailLevel><IncludeItemSpecifics>true</IncludeItemSpecifics><IncludeItemCompatibilityList>true</IncludeItemCompatibilityList>",
          );
          const item = result.at("Item");
          if (!item) throw Error();
          return { item, id };
        }),
      );
      const { rows, rejected } = normalizeBatch(results, environment, c.seller);
      if (rows.length) {
        const write = await client
          .from("services")
          .upsert(rows, { onConflict: "environment,ebay_item_id" });
        if (write.error) throw write.error;
      }
      state.rejected.push(...rejected);
      state.next += results.length;
      await update({ metadata: state, records_received: state.next - state.rejected.length });
    }
    const done = state.next === state.ids.length;
    let removed = 0;
    // Never retire listings or advance freshness after a rejected detail.
    if (done && state.rejected.length) {
      await client.from("ebay_connection_status")
        .update({ last_sync_status: "failed", last_error: "Check rejected listings" })
        .eq("environment", environment);
      await update({
        status: "failed",
        completed_at: now(),
        error_summary: state.rejected.length + " rejected. Check item IDs: " +
          state.rejected.slice(0, 5).join(", "),
        metadata: {
          ...state, ids: [], next: 0, rejected: [],
          rejected_ids: state.rejected, after: Date.now() + 600000,
        },
      });
      return "failed";
    }
    if (done) {
      const confirmed = await manifest();
      if (confirmed.join() !== state.ids.join()) {
        state = { ...state, ids: [], next: 0 };
        throw Error("Manifest changed");
      }
      const old = await client
        .from("services")
        .select("id,ebay_item_id")
        .eq("environment", environment)
        .eq("is_active", true)
        .lt("last_synced_at", state.start)
        .limit(1000);
      if (old.error || old.data.length >= 1000) throw Error();
      const missing = old.data.filter(
        (r) => !confirmed.includes(r.ebay_item_id),
      );
      if (missing.length > Math.max(2, confirmed.length * 0.1))
        throw Error("Review removals");
      if (missing.length) {
        const retired = await client
          .from("services")
          .update({
            is_active: false,
            is_published: false,
            listing_status: "unavailable",
          })
          .eq("environment", environment)
          .in(
            "id",
            missing.map((x) => x.id),
          )
          .lt("last_synced_at", state.start);
        if (retired.error) throw retired.error;
        removed = missing.length;
      }
    }
    const status = done ? "success" : "partial";
    const summary = await client
      .from("ebay_connection_status")
      .update({
        last_sync_status: status,
        last_successful_sync_at: done ? now() : undefined,
        last_error: null,
      })
      .eq("environment", environment);
    if (summary.error) throw summary.error;
    await update({
      status,
      completed_at: now(),
      metadata: done ? {} : state,
      records_deactivated: removed,
    });
    return status;
  } catch (e) {
    state.after =
      Date.now() +
      (e instanceof Error && e.message === "Quota" ? 1800000 : 120000);
    await update({
      status: "failed",
      completed_at: now(),
      metadata: state,
      error_summary: "Check consent, API quota and listing completeness.",
    });
    await client
      .from("ebay_connection_status")
      .update({ last_sync_status: "failed", last_error: "Sync needs review" })
      .eq("environment", environment);
    throw Error("Sync failed");
  }
}
