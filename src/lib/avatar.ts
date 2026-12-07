/**
 * Gender-neutral monogram SVG data-URI avatar fallback so newly registered
 * creators without a photo never receive a mismatched stock model image.
 */

export function extractInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "IN";
  const first = parts[0] ?? "IN";
  if (parts.length === 1) {
    return first.slice(0, 2).toLocaleUpperCase("tr-TR");
  }
  const last = parts[parts.length - 1] ?? "";
  return ((first[0] ?? "") + (last[0] ?? "")).toLocaleUpperCase("tr-TR");
}

export function buildInitialsAvatarDataUri(name: string): string {
  const initials = extractInitials(name)
    .replace(/&/g, "")
    .replace(/</g, "")
    .replace(/>/g, "")
    .replace(/"/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#312e81"/><stop offset="100%" stop-color="#059669"/></linearGradient></defs><rect width="240" height="240" rx="48" fill="url(#g)"/><text x="50%" y="53%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="84" font-weight="800">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
