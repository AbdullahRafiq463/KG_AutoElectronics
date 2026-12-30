import { z } from "zod";
import { SITE_CONFIG } from "@/lib/config/site";
import { limit, extractClientIp } from "@/lib/security/rate-limit";
const event = z
  .object({
    id: z.uuid(),
    consent: z.literal(true),
    name: z.enum([
      "view_item",
      "search",
      "generate_lead",
      "whatsapp_click",
      "email_click",
      "phone_click",
      "ebay_click",
    ]),
  })
  .strict();
export async function POST(req: Request) {
  const measurement_id = process.env.GA_MEASUREMENT_ID,
    api_secret = process.env.GA_API_SECRET;
  if (
    process.env.NEXT_PUBLIC_METRICS_ENABLED !== "true" ||
    !measurement_id ||
    !api_secret ||
    req.headers.get("origin") !== SITE_CONFIG.url
  )
    return new Response(null, { status: 403 });
  try {
    if (
      !req.headers.get("content-length") ||
      Number(req.headers.get("content-length")) > 256
    )
      return new Response(null, { status: 413 });
    const { id, name } = event.parse(await req.json());
    await limit("metric:" + extractClientIp(req.headers), 100);
    await fetch(
      "https://www.google-analytics.com/mp/collect?" +
        new URLSearchParams({ measurement_id, api_secret }),
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({ client_id: id, events: [{ name }] }),
      },
    );
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
