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
  "a",
] as const;

/**
 * Strictly sanitizes third-party eBay listing HTML server-side before any
 * browser rendering. Strips scripts, iframes, style tags, inline styles,
 * event handlers, and non-HTTP(S) links.
 */
export function sanitizeEbayHtml(rawHtml: string | null | undefined): string | null {
  if (!rawHtml || !rawHtml.trim()) {
    return null;
  }

  const cleaned = sanitizeHtml(rawHtml, {
    allowedTags: [...ALLOWED_TAGS],
    allowedAttributes: {
      a: ["href", "rel", "target"],
    },
    allowedSchemes: ["https", "http"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...(attribs.href ? { href: attribs.href } : {}),
          target: "_blank",
          rel: "noopener noreferrer nofollow",
        },
      }),
    },
  }).trim();

  return cleaned.length > 0 ? cleaned : null;
}
