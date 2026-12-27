#!/usr/bin/env node
/**
 * Automated SEO & GEO Audit Script for InfluNex.
 * - Default (offline/CI): validates source configs, canonical host consistency,
 *   absence of leaked staging/localhost links, not-found page, robots.txt route,
 *   and sitemap index structure.
 * - With `--live`: probes production URLs, redirects, XML sitemaps, metadata,
 *   canonical tags, H1 counts, JSON-LD parseability, and 404 responses.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const LIVE_ORIGIN = "https://www.influnex.com.tr";
const errors = [];
const warnings = [];

function check(condition, msg, level = "error") {
  if (!condition) {
    if (level === "warn") warnings.push(msg);
    else errors.push(msg);
  }
}

function read(rel) {
  const full = path.join(ROOT, rel);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : null;
}

function runStaticChecks() {
  const seoConfig = read("src/lib/seo/seoConfig.ts");
  check(Boolean(seoConfig), "Missing src/lib/seo/seoConfig.ts");
  check(
    seoConfig?.includes('canonicalHost: "www.influnex.com.tr"'),
    "SEO_CONFIG.canonicalHost must be www.influnex.com.tr"
  );

  check(Boolean(read("src/app/not-found.tsx")), "Missing custom src/app/not-found.tsx");
  check(
    Boolean(read("src/app/favicon.ico/route.ts")),
    "Missing src/app/favicon.ico/route.ts redirect handler"
  );

  const robots = read("src/app/robots.txt/route.ts") || "";
  for (const agent of [
    "Googlebot",
    "Googlebot-Image",
    "Googlebot-Video",
    "Bingbot",
    "OAI-SearchBot",
    "PerplexityBot",
    "Claude-SearchBot",
    "Applebot",
    "GPTBot",
    "Google-Extended",
    "ClaudeBot",
  ]) {
    check(robots.includes(agent), `robots.txt route missing User-agent: ${agent}`);
  }

  const layout = read("src/app/layout.tsx") || "";
  check(
    !layout.includes("window.location.replace"),
    "src/app/layout.tsx must not contain inline JS host redirects"
  );

  const firebaseJson = read("firebase.json");
  check(Boolean(firebaseJson), "Missing firebase.json");
  if (firebaseJson) {
    const parsed = JSON.parse(firebaseJson);
    const headers = parsed?.hosting?.headers || [];
    for (const target of ["/sitemap.xml", "/sitemaps/**", "/llms.txt", "/llms-full.txt"]) {
      const rule = headers.find((h) => h.source === target);
      const cc = rule?.headers?.find((kv) => kv.key.toLowerCase() === "cache-control")?.value || "";
      check(
        Boolean(cc && !cc.includes("no-store")),
        `firebase.json ${target} should use cacheable s-maxage instead of no-store (got: ${cc || "missing"})`
      );
    }
  }

  const middleware = read("src/middleware.ts") || "";
  check(
    middleware.includes('request.nextUrl.pathname === "/"') &&
      middleware.includes("301"),
    "src/middleware.ts must redirect '/' to '/tr' in a single 301 hop"
  );

  // Ensure no accidental canonical/link leaks of vercel.app or netlify.app inside src/
  const walk = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walk(full));
      else if (/\.(ts|tsx|js|jsx|mjs)$/.test(ent.name)) out.push(full);
    }
    return out;
  };
  for (const file of walk(path.join(ROOT, "src"))) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    const content = fs.readFileSync(file, "utf8");
    check(
      !/https?:\/\/[^"'`\s]*(vercel\.app|netlify\.app)/i.test(content),
      `Unexpected staging host reference in ${rel}`
    );
    if (!rel.endsWith("apiGuard.ts") && !rel.endsWith("brand-scan/route.ts")) {
      check(
        !/https?:\/\/localhost:3000/i.test(content),
        `Unexpected localhost:3000 reference in ${rel}`
      );
    }
  }
}

async function runLiveChecks() {
  const probeUrls = [
    ["https://www.influnex.com.tr/robots.txt", 200],
    ["https://www.influnex.com.tr/sitemap.xml", 200],
    ["https://www.influnex.com.tr/llms.txt", 200],
    ["https://www.influnex.com.tr/llms-full.txt", 200],
    ["https://www.influnex.com.tr/olmayan-bir-sayfa-test", 404],
  ];
  for (const [url, expected] of probeUrls) {
    const res = await fetch(url, { redirect: "manual" });
    check(res.status === expected, `${url} expected ${expected}, got ${res.status}`);
  }

  const smXml = await (await fetch(`${LIVE_ORIGIN}/sitemap.xml`)).text();
  const locs = [...smXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  check(locs.length >= 1, "sitemap.xml contains no child sitemaps");
  for (const loc of locs) {
    const xml = await (await fetch(loc)).text();
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    check(urls.length <= 50000, `${loc} exceeds 50,000 URL limit`);
    check(new Set(urls).size === urls.length, `${loc} has duplicate <loc> entries`);
    const bad = urls.filter((u) => !u.startsWith(`${LIVE_ORIGIN}/`));
    check(bad.length === 0, `${loc} contains non-canonical URLs: ${bad.slice(0, 3).join(", ")}`);
  }

  const corePages = ["/tr", "/en", "/tr/influencer", "/tr/ugc", "/tr/model-cast", "/tr/reklam-yuzu", "/tr/nasil-calisir", "/tr/marka-tarama", "/tr/hakkimizda"];
  const titles = new Map();
  for (const p of corePages) {
    const res = await fetch(`${LIVE_ORIGIN}${p}`);
    const html = await res.text();
    check(res.status === 200, `${p} returned ${res.status}`);
    const title = (html.match(/<title[^>]*>(.*?)<\/title>/is)?.[1] || "").trim();
    const desc = (html.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i)?.[1] || "").trim();
    const canon = (html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i)?.[1] || "").trim();
    const h1Count = (html.match(/<h1\b/gi) || []).length;
    check(Boolean(title), `${p} missing <title>`);
    check(Boolean(desc), `${p} missing meta description`);
    check(canon === `${LIVE_ORIGIN}${p}`, `${p} canonical mismatch: ${canon}`);
    check(h1Count === 1, `${p} expected 1 H1, got ${h1Count}`);
    if (title) titles.set(title, [...(titles.get(title) || []), p]);
    for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gis)) {
      try {
        JSON.parse(m[1]);
      } catch {
        errors.push(`${p} contains invalid JSON-LD`);
      }
    }
  }
  for (const [t, pages] of titles.entries()) {
    check(pages.length === 1, `Duplicate title "${t}" on ${pages.join(", ")}`);
  }
}

async function main() {
  runStaticChecks();
  if (process.argv.includes("--live")) {
    await runLiveChecks();
  }

  if (warnings.length > 0) {
    console.warn("SEO warnings:");
    for (const w of warnings) console.warn(`  - ${w}`);
  }
  if (errors.length > 0) {
    console.error("SEO audit FAILED:");
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(
    `SEO audit PASSED (${process.argv.includes("--live") ? "static + live" : "static"}).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
