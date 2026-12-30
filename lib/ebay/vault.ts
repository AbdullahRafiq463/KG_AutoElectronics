import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
function key(secret: string) {
  if (!/^[a-f0-9]{64}$/i.test(secret)) throw Error("Invalid vault key");
  return Buffer.from(secret, "hex");
}
export function seal(secret: string, context: string, text: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}
export function open(secret: string, context: string, encoded: string) {
  const bytes = Buffer.from(encoded, "base64url"),
    cipher = createDecipheriv(
      "aes-256-gcm",
      key(secret),
      bytes.subarray(0, 12),
    );
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([
    cipher.update(bytes.subarray(28)),
    cipher.final(),
  ]).toString();
}
