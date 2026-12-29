import dns from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { SITE_CONTACT } from "@/lib/config/contact";

export const MAIL_SYNC_INTERVAL_MS = 2 * 60 * 60 * 1000; // 2 hours
export const MAIL_SYNC_INTERVAL_MINUTES = 120;
export const MAIL_SYNC_COOLDOWN_MS = 60 * 1000; // 60s safety cooldown

export interface ImapRuntimeConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  smtpHost: string;
  smtpPort: number;
}

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["2002::", 16],
  ["100::", 64],
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

function mappedIpv4(ipv6: string): string | null {
  let host: string;
  try {
    host = new URL(`http://[${ipv6}]/`).hostname.slice(1, -1);
  } catch {
    return null;
  }
  const match = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!match) return null;
  const high = parseInt(match[1] ?? "0", 16);
  const low = parseInt(match[2] ?? "0", 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join(".");
}

export function isPrivateIpAddress(ip: string): boolean {
  const value = ip.trim().toLowerCase();
  const version = isIP(value);
  if (version === 4) return blocked.check(value, "ipv4");
  if (version === 6) {
    const dotted = value.match(
      /^(?:0{0,4}:){0,5}(?::|0{0,4}:)?ffff:(\d+\.\d+\.\d+\.\d+)$/
    );
    const v4 = dotted?.[1] ?? mappedIpv4(value);
    if (v4) return isPrivateIpAddress(v4);
    return blocked.check(value, "ipv6");
  }
  return true;
}

const DNS_CACHE_TTL_MS = 5 * 60 * 1000;
const dnsCache = new Map<string, { address: string; expires: number }>();

/**
 * Resolves the mail host once, rejects private/internal IP ranges (SSRF guard),
 * and pins the socket to the verified IP while TLS validates the real hostname.
 */
export async function resolvePublicMailHost(host: string): Promise<string> {
  const cleanHost = host.trim().toLowerCase();
  if (!cleanHost) {
    throw new Error("MAIL_HOST_EMPTY");
  }
  const cached = dnsCache.get(cleanHost);
  if (cached && cached.expires > Date.now()) {
    return cached.address;
  }
  const records = await dns.lookup(cleanHost, { all: true, verbatim: true });
  if (!records.length || records.some((r) => isPrivateIpAddress(r.address))) {
    throw new Error("MAIL_HOST_BLOCKED");
  }
  const address = records[0]?.address;
  if (!address) {
    throw new Error("MAIL_HOST_UNRESOLVED");
  }
  dnsCache.set(cleanHost, { address, expires: Date.now() + DNS_CACHE_TTL_MS });
  return address;
}

export function getMailboxConfig(): ImapRuntimeConfig {
  const smtpHost = (
    process.env.INFLUNEX_SMTP_HOST || "mail.kurumsaleposta.com"
  ).trim();
  const smtpPort = Number(process.env.INFLUNEX_SMTP_PORT || "465");
  const host = (process.env.INFLUNEX_IMAP_HOST || smtpHost).trim();
  const port = Number(process.env.INFLUNEX_IMAP_PORT || "993");
  const user = (process.env.INFLUNEX_SMTP_USER || SITE_CONTACT.email).trim();
  const pass = (
    process.env.INFLUNEX_IMAP_PASS ||
    process.env.INFLUNEX_SMTP_PASS ||
    ""
  ).trim();
  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 993,
    secure: port !== 143,
    user,
    pass,
    smtpHost,
    smtpPort: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 465,
  };
}

export function isMailboxConfigured(): boolean {
  const cfg = getMailboxConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}
