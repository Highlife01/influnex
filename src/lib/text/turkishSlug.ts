const TURKISH_CHAR_MAP: Record<string, string> = {
  İ: "i",
  I: "i",
  ı: "i",
  i: "i",
  Ğ: "g",
  ğ: "g",
  Ü: "u",
  ü: "u",
  Ş: "s",
  ş: "s",
  Ö: "o",
  ö: "o",
  Ç: "c",
  ç: "c",
};

/**
 * Transliterates Turkish letters before lowercasing so capital dotted `İ`
 * never splits into `i` + U+0307 combining dot -> `i-` in URLs.
 */
export function transliterateTurkishToAscii(raw: string): string {
  return String(raw || "")
    .replace(/[İIıiĞğÜüŞşÖöÇç]/g, (ch) => TURKISH_CHAR_MAP[ch] || ch)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Converts a display name, social handle, or email prefix into a clean
 * lowercase hyphenated URL slug (`[a-z0-9-]`).
 */
export function slugifyTurkishUsername(raw: string): string {
  return transliterateTurkishToAscii(raw)
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Sanitizes live typing inside username `<input>` fields while preserving
 * in-progress hyphens and converting Turkish characters cleanly.
 */
export function sanitizeLiveUsernameInput(raw: string): string {
  return transliterateTurkishToAscii(raw)
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9-]/g, "");
}
