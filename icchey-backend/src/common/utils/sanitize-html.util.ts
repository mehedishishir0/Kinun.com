const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "del",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "a",
  "span",
  "mark",
  "div",
  "font",
]);

const DROP_WITH_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "noscript",
  "template",
]);

const SAFE_URL_REGEX = /^(https?:\/\/|mailto:|\/)/i;
const SAFE_COLOR_REGEX = /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)|[a-z]{3,20})$/i;
const SAFE_ALIGN_REGEX = /^(left|center|right|justify)$/i;

function sanitizeStyleAttribute(rawStyle: string): string {
  const safeRules: string[] = [];
  for (const part of rawStyle.split(";")) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (!val) continue;

    if (
      (prop === "color" || prop === "background-color" || prop === "background") &&
      SAFE_COLOR_REGEX.test(val)
    ) {
      safeRules.push(`${prop === "background" ? "background-color" : prop}: ${val}`);
    } else if (prop === "text-align" && SAFE_ALIGN_REGEX.test(val)) {
      safeRules.push(`text-align: ${val.toLowerCase()}`);
    }
  }
  return safeRules.join("; ");
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function sanitizeTagAttributes(tagName: string, rawAttrs: string): string {
  if (!rawAttrs) return "";
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const output: string[] = [];
  let hasTargetBlank = false;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const rawValue = (match[2] ?? match[3] ?? match[4] ?? "").trim();

    if (name.startsWith("on")) continue;

    if (name === "style" && rawValue) {
      const cleanStyle = sanitizeStyleAttribute(rawValue);
      if (cleanStyle) {
        output.push(`style="${escapeAttr(cleanStyle)}"`);
      }
      continue;
    }

    if (tagName === "a") {
      if (name === "href" && SAFE_URL_REGEX.test(rawValue)) {
        output.push(`href="${escapeAttr(rawValue)}"`);
      } else if (name === "target" && rawValue === "_blank") {
        hasTargetBlank = true;
        output.push(`target="_blank"`);
      }
      continue;
    }

    if (tagName === "font" && name === "color" && SAFE_COLOR_REGEX.test(rawValue)) {
      output.push(`color="${escapeAttr(rawValue)}"`);
    }
  }

  if (tagName === "a" && hasTargetBlank) {
    output.push(`rel="noopener noreferrer"`);
  }

  return output.length > 0 ? ` ${output.join(" ")}` : "";
}

/**
 * Allowlist-based sanitizer for rich product description HTML.
 * Removes scripts, embeds, event handlers, and unsafe URLs/styles.
 */
export function sanitizeRichHtml(input: string | undefined | null): string | null {
  if (!input) return null;
  let html = input.trim();
  if (!html) return null;

  // Strip comments
  html = html.replace(/<!--[\s\S]*?-->/g, "");

  // Drop dangerous container tags together with their contents
  for (const tag of DROP_WITH_CONTENT_TAGS) {
    const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi");
    html = html.replace(re, "");
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    html = html.replace(selfRe, "");
  }

  // Filter remaining tags via allowlist
  html = html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return "";
    }
    const isClosing = full.startsWith("</");
    if (isClosing) {
      return tag === "br" ? "" : `</${tag}>`;
    }
    if (tag === "br") {
      return "<br />";
    }
    const cleanAttrs = sanitizeTagAttributes(tag, rawAttrs);
    return `<${tag}${cleanAttrs}>`;
  });

  // Treat markup with no visible text as empty
  const textOnly = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .trim();
  if (!textOnly) return null;

  return html;
}
