import "server-only";

import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "ul",
  "ol",
  "li",
  "strong",
  "b",
  "em",
  "i",
  "h3",
  "h4",
  "blockquote",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
] as const;

/**
 * Strictly sanitizes third-party eBay listing HTML server-side before any
 * browser rendering. Strips scripts, iframes, style tags, inline styles,
 * event handlers, and non-HTTP(S) links.
 */
export function sanitizeEbayHtml(
  rawHtml: string | null | undefined,
): string | null {
  if (!rawHtml || !rawHtml.trim()) {
    return null;
  }

  const cleaned = sanitizeHtml(rawHtml, {
    allowedTags: [...ALLOWED_TAGS],
    allowedAttributes: {},
    allowedSchemes: [],
    nonTextTags: [
      "script",
      "style",
      "iframe",
      "noscript",
      "textarea",
      "form",
      "svg",
      "object",
      "template",
      "embed",
      "math",
    ],
    nestingLimit: 12,
  }).trim();

  return cleaned.length > 0 ? cleaned : null;
}
