import "server-only";
import { SaxesParser } from "saxes";
import type { EbayEnvConfig } from "@/lib/config/server-env";

export class Xml {
  children: Xml[] = [];
  value = "";
  constructor(
    public tag: string,
    public attrs: Record<string, string> = {},
  ) {}
  all(tag: string) {
    return this.children.filter((node) => node.tag === tag);
  }
  at(path: string): Xml | undefined {
    return path
      .split(".")
      .reduce<Xml | undefined>((n, k) => n?.all(k)[0], this);
  }
  text(path: string) {
    return this.at(path)?.value.trim() || "";
  }
}
export function parseXML(xml: string) {
  const root = new Xml("root"),
    stack = [root];
  let count = 0;
  const parser = new SaxesParser({ xmlns: false });
  parser.on("doctype", () => {
    throw Error("DTD rejected");
  });
  parser.on("opentag", (tag) => {
    if (stack.length > 64 || ++count > 80000) throw Error("XML limit");
    const node = new Xml(tag.name.split(":").pop()!, tag.attributes);
    stack.at(-1)!.children.push(node);
    stack.push(node);
  });
  parser.on("closetag", () => {
    stack.pop();
  });
  const append = (text: string) => {
    stack.at(-1)!.value += text;
  };
  parser.on("text", append);
  parser.on("cdata", append);
  parser.write(xml).close();
  return root.children[0];
}
export const host = (cfg: EbayEnvConfig) =>
  cfg.environment === "sandbox" ? "sandbox.ebay.com" : "ebay.com";
export async function trading(
  cfg: EbayEnvConfig,
  token: string,
  call: "GetUser" | "GetMyeBaySelling" | "GetItem",
  params = "",
) {
  const res = await fetch("https://api." + host(cfg) + "/ws/api.dll", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(9000),
    headers: {
      "X-EBAY-API-CALL-NAME": call,
      "X-EBAY-API-SITEID": "3",
      "X-EBAY-API-COMPATIBILITY-LEVEL": "1455",
      "X-EBAY-API-IAF-TOKEN": token,
      "Content-Type": "text/xml; charset=utf-8",
    },
    body:
      '<?xml version="1.0" encoding="utf-8"?><' +
      call +
      'Request xmlns="urn:ebay:apis:eBLBaseComponents">' +
      params +
      "</" +
      call +
      "Request>",
  });
  if (!res.ok || !res.body)
    throw Error(res.status === 429 ? "Quota" : "Trading unavailable");
  const stream = res.body.getReader(),
    decoder = new TextDecoder();
  let body = "",
    size = 0;
  while (true) {
    const { value, done } = await stream.read();
    if (done) break;
    if ((size += value.length) > 8000000) {
      await stream.cancel();
      throw Error("XML too large");
    }
    body += decoder.decode(value, { stream: true });
  }
  const root = parseXML(body + decoder.decode());
  if (root.tag !== call + "Response" || root.text("Ack") !== "Success")
    throw Error("Trading response incomplete");
  return root;
}
