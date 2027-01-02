import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";
import { resolveCreatorSocialLinks } from "@/lib/social/creatorSocialLinks";
import type { PublicCreatorProfile } from "@/lib/types/domain";

function escapeVCardText(value: string): string {
  return String(value || "")
    .replaceAll("\\", "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,");
}

/**
 * Generates an RFC 6350 / vCard 3.0 UTF-8 contact card strictly from public profile data.
 * Private phone/email/IBAN fields are never read or included.
 */
export function buildCreatorVCard(profile: PublicCreatorProfile): string {
  const safeUsername = encodeURIComponent(profile.username);
  const profileUrl = `${SITE_BASE_URL}/tr/influencer/${safeUsername}`;
  const cardUrl = `${SITE_BASE_URL}/kart/${safeUsername}`;
  const cleanName = profile.displayName.trim() || `@${profile.username}`;
  const socialLinks = resolveCreatorSocialLinks(profile);

  const lines: string[] = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVCardText(cleanName)}`,
    `N:;${escapeVCardText(cleanName)};;;`,
    `NICKNAME:${escapeVCardText(`@${profile.username}`)}`,
    "ORG:InfluNex İçerik Üreticisi",
  ];

  if (profile.headlineTr?.trim()) {
    lines.push(`TITLE:${escapeVCardText(profile.headlineTr.trim())}`);
  }

  lines.push(`URL;TYPE=PREF:${cardUrl}`);
  lines.push(`URL:${profileUrl}`);
  for (const social of socialLinks) {
    lines.push(`URL:${social.url}`);
  }

  if (profile.cityNameTr?.trim()) {
    lines.push(
      `ADR;TYPE=WORK:;;;${escapeVCardText(profile.cityNameTr.trim())};;;Türkiye`
    );
  }

  const noteParts = [
    profile.bioTr?.trim(),
    `InfluNex Profili: ${profileUrl}`,
    `Dijital Kartvizit: ${cardUrl}`,
  ].filter(Boolean);
  if (noteParts.length > 0) {
    lines.push(`NOTE:${escapeVCardText(noteParts.join(" · "))}`);
  }

  lines.push("END:VCARD");
  return `${lines.join("\r\n")}\r\n`;
}
