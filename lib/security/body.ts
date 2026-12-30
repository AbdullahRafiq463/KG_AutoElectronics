import { ValidationError } from "@/lib/errors/app-error";
export const MAX_FILES_BYTES = 4000000;
export async function boundedBody(req: Request) {
  const max = 4200000;
  if (!req.body || Number(req.headers.get("content-length")) > max)
    throw new ValidationError("Request too large or missing.");
  const reader = req.body.getReader(),
    chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    if ((size += next.value.byteLength) > max) {
      await reader.cancel();
      throw new ValidationError("Attachments must total 4 MB or less.");
    }
    chunks.push(new Uint8Array(next.value));
  }
  return new Response(new Blob(chunks), {
    headers: { "content-type": req.headers.get("content-type") || "" },
  });
}
