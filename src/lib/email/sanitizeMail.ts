import sanitizeHtml from "sanitize-html";
import type { MailAuthStatus } from "./mailboxTypes";

const SAFE_IMAGE_SRC =
  /^(?:https?:\/\/|data:image\/(?:png|jpe?g|pjpeg|gif|webp|bmp|avif|x-icon|vnd\.microsoft\.icon);base64,)/i;
const SAFE_CSS_URL =
  /^(?:https?:\/\/|data:image\/(?:png|jpe?g|pjpeg|gif|webp|bmp|avif);base64,)/i;
const DANGEROUS_CSS =
  /@import\b|expression\s*\(|javascript\s*:|vbscript\s*:|-moz-binding\s*:|behavior\s*:|<\/?style/i;

function sanitizeCssUrls(css: string, allowRemoteUrl: boolean): string {
  return css.replace(
    /url\(\s*(['"]?)([^)'"\r\n]+)\1\s*\)/gi,
    (_match, _q, rawUrl) => {
      const clean = String(rawUrl || "").trim();
      if (!SAFE_CSS_URL.test(clean)) return "none";
      if (!allowRemoteUrl && /^https?:\/\//i.test(clean)) return "none";
      return `url("${clean.replace(/["'<>\\]/g, "")}")`;
    }
  );
}

function sanitizeInlineCss(rawStyle: string, allowRemoteUrl = true): string {
  const src = rawStyle.trim();
  if (!src) return "";
  const kept: string[] = [];
  for (const part of src.split(";")) {
    const decl = part.trim();
    if (!decl || !decl.includes(":")) continue;
    if (DANGEROUS_CSS.test(decl)) continue;
    const colon = decl.indexOf(":");
    const prop = decl.slice(0, colon).trim().toLowerCase();
    let val = decl.slice(colon + 1).trim();
    if (!/^-?[a-z][a-z0-9-]*$/i.test(prop) || !val) continue;
    if (prop === "position" && /^fixed$/i.test(val)) val = "relative";
    val = sanitizeCssUrls(val, allowRemoteUrl).replace(/</g, "");
    if (!val || (val === "none" && /url\(/i.test(decl))) continue;
    kept.push(`${prop}: ${val}`);
  }
  return kept.join("; ");
}

function sanitizeStyleBlock(rawCss: string): string {
  let css = rawCss.slice(0, 60_000);
  if (!css.trim()) return "";
  css = css
    .replace(/<!--|-->/g, "")
    .replace(/<\/?\s*style[^>]*>/gi, "")
    .replace(/@import\b[^;]*(;|$)/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "none")
    .replace(/(?:javascript|vbscript)\s*:[^;}"']*/gi, "none")
    .replace(/(?:-moz-binding|behavior)\s*:[^;}"']*/gi, "")
    .replace(/position\s*:\s*fixed/gi, "position: relative")
    .replace(/</g, "\\3c ");
  return sanitizeCssUrls(css, true).trim();
}

export function sanitizeMailHtml(input: string): string {
  const raw = String(input || "");
  if (!raw.trim()) return "";
  const cleaned = sanitizeHtml(raw, {
    allowVulnerableTags: true,
    allowedTags: [
      "a", "abbr", "address", "article", "aside", "b", "bdi", "bdo", "blockquote", "br",
      "caption", "center", "cite", "code", "col", "colgroup", "dd", "del", "details", "dfn",
      "div", "dl", "dt", "em", "figcaption", "figure", "font", "footer", "h1", "h2", "h3",
      "h4", "h5", "h6", "header", "hr", "i", "img", "ins", "kbd", "li", "main", "mark", "nav",
      "ol", "p", "pre", "q", "s", "samp", "section", "small", "span", "strong", "style", "sub",
      "summary", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "time", "tr", "tt",
      "u", "ul", "var", "wbr",
    ],
    allowedAttributes: {
      "*": ["style", "class", "id", "dir", "lang", "title", "align", "valign", "bgcolor", "width", "height", "role"],
      a: ["href", "target", "rel", "name"],
      img: ["src", "alt", "width", "height", "border", "hspace", "vspace"],
      font: ["color", "face", "size"],
      td: ["colspan", "rowspan", "align", "valign", "width", "height", "bgcolor", "nowrap"],
      th: ["colspan", "rowspan", "align", "valign", "width", "height", "bgcolor", "nowrap", "scope"],
      table: ["width", "align", "border", "cellpadding", "cellspacing", "bgcolor", "rules", "frame"],
      tr: ["align", "valign", "bgcolor"],
      col: ["span", "width", "align", "valign"],
      colgroup: ["span", "width", "align", "valign"],
      hr: ["color", "size", "width", "noshade"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: {
      "*": (tagName, attribs) => {
        const next = { ...attribs };
        if (next.style) {
          const css = sanitizeInlineCss(next.style);
          if (css) next.style = css;
          else delete next.style;
        }
        return { tagName, attribs: next };
      },
      a: (_tag, attribs) => {
        const href = String(attribs.href || "").trim();
        const isWebOrMail = /^(https?:|mailto:)/i.test(href);
        const isSafeTel = /^tel:\+?[0-9()\-\s]{5,25}$/i.test(href);
        const next = { ...attribs };
        if (isWebOrMail) {
          next.href = href;
          next.target = "_blank";
          next.rel = "noreferrer noopener";
        } else if (isSafeTel) {
          next.href = href;
          delete next.target;
          delete next.rel;
        } else {
          delete next.href;
          delete next.target;
          delete next.rel;
        }
        return { tagName: "a", attribs: next };
      },
      img: (_tag, attribs) => {
        const src = String(attribs.src || "").trim();
        const next: Record<string, string> = { ...attribs, alt: attribs.alt || "" };
        if (SAFE_IMAGE_SRC.test(src)) {
          next.src = src;
        } else {
          delete next.src;
        }
        return { tagName: "img", attribs: next };
      },
    },
  });

  return cleaned.replace(
    /<style\b[^>]*>([\s\S]*?)<\/style>/gi,
    (_m, cssBody: string) => {
      const style = sanitizeStyleBlock(cssBody);
      return style ? `<style>${style}</style>` : "";
    }
  );
}

export function hasRemoteImagesInHtml(html: string): boolean {
  return (
    /<img\b[^>]*\bsrc\s*=\s*['"]?https?:\/\//i.test(html) ||
    /url\(\s*['"]?https?:\/\//i.test(html)
  );
}

export function textToMailHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.6;color:#0f172a;white-space:pre-wrap;">${escaped.replace(/\r?\n/g, "<br />")}</div>`;
}

export function htmlToPlainPreview(input: string, maxLen = 160): string {
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function parseAuthResultsHeader(rawHeader?: string): MailAuthStatus | undefined {
  const raw = (rawHeader || "").toLowerCase();
  if (!raw.trim()) return undefined;
  const spfMatch = raw.match(/\bspf=(pass|fail|softfail|neutral|none)\b/);
  const dkimMatch = raw.match(/\bdkim=(pass|fail|none)\b/);
  const dmarcMatch = raw.match(/\bdmarc=(pass|fail|none)\b/);
  if (!spfMatch && !dkimMatch && !dmarcMatch) return undefined;
  return {
    spf: (spfMatch?.[1] as MailAuthStatus["spf"]) || "none",
    dkim: (dkimMatch?.[1] as MailAuthStatus["dkim"]) || "none",
    dmarc: (dmarcMatch?.[1] as MailAuthStatus["dmarc"]) || "none",
  };
}
