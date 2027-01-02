import type { DigitalCardThemeKey } from "@/lib/types/domain";

export interface DigitalCardTheme {
  key: DigitalCardThemeKey;
  label: string;
  swatchClass: string;
  pageBgClass: string;
  cardBorderClass: string;
  headerBgClass: string;
  headerTitleClass: string;
  headerSubClass: string;
  headerMetaClass: string;
  headerBioClass: string;
  factPillClass: string;
  primaryCtaClass: string;
  featuredLinkClass: string;
  linkBadgeClass: string;
}

export const DIGITAL_CARD_THEMES: Record<DigitalCardThemeKey, DigitalCardTheme> = {
  slate: {
    key: "slate",
    label: "Gece",
    swatchClass: "bg-slate-900 border-slate-700",
    pageBgClass: "bg-slate-100",
    cardBorderClass: "border-slate-200",
    headerBgClass: "bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950",
    headerTitleClass: "text-white",
    headerSubClass: "text-indigo-200",
    headerMetaClass: "text-slate-300",
    headerBioClass: "text-slate-200",
    factPillClass: "border-white/15 bg-white/10 text-slate-100",
    primaryCtaClass: "bg-indigo-600 hover:bg-indigo-700 text-white",
    featuredLinkClass: "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 text-slate-900",
    linkBadgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  emerald: {
    key: "emerald",
    label: "Zümrüt",
    swatchClass: "bg-emerald-700 border-emerald-500",
    pageBgClass: "bg-emerald-50/60",
    cardBorderClass: "border-emerald-200",
    headerBgClass: "bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800",
    headerTitleClass: "text-white",
    headerSubClass: "text-emerald-200",
    headerMetaClass: "text-emerald-100/90",
    headerBioClass: "text-emerald-50",
    factPillClass: "border-white/15 bg-white/10 text-emerald-50",
    primaryCtaClass: "bg-emerald-700 hover:bg-emerald-800 text-white",
    featuredLinkClass: "border-emerald-200/80 bg-white hover:border-emerald-500 hover:bg-emerald-50/40 text-slate-900",
    linkBadgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  royal: {
    key: "royal",
    label: "İndigo",
    swatchClass: "bg-indigo-700 border-indigo-500",
    pageBgClass: "bg-indigo-50/60",
    cardBorderClass: "border-indigo-200",
    headerBgClass: "bg-gradient-to-br from-indigo-950 via-blue-900 to-violet-800",
    headerTitleClass: "text-white",
    headerSubClass: "text-sky-200",
    headerMetaClass: "text-indigo-100/90",
    headerBioClass: "text-indigo-50",
    factPillClass: "border-white/15 bg-white/10 text-indigo-50",
    primaryCtaClass: "bg-indigo-700 hover:bg-indigo-800 text-white",
    featuredLinkClass: "border-indigo-200/80 bg-white hover:border-indigo-500 hover:bg-indigo-50/50 text-slate-900",
    linkBadgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  amber: {
    key: "amber",
    label: "Kehribar",
    swatchClass: "bg-amber-700 border-amber-500",
    pageBgClass: "bg-amber-50/50",
    cardBorderClass: "border-amber-200",
    headerBgClass: "bg-gradient-to-br from-stone-950 via-stone-900 to-amber-900",
    headerTitleClass: "text-white",
    headerSubClass: "text-amber-200",
    headerMetaClass: "text-amber-100/85",
    headerBioClass: "text-stone-100",
    factPillClass: "border-amber-200/20 bg-amber-100/10 text-amber-50",
    primaryCtaClass: "bg-amber-700 hover:bg-amber-800 text-white",
    featuredLinkClass: "border-amber-200/80 bg-white hover:border-amber-500 hover:bg-amber-50/50 text-slate-900",
    linkBadgeClass: "bg-amber-50 text-amber-900 border-amber-200",
  },
  light: {
    key: "light",
    label: "Açık",
    swatchClass: "bg-white border-slate-400",
    pageBgClass: "bg-slate-50",
    cardBorderClass: "border-slate-200",
    headerBgClass: "bg-gradient-to-br from-white via-slate-50 to-slate-100 border-b border-slate-200",
    headerTitleClass: "text-slate-950",
    headerSubClass: "text-indigo-700",
    headerMetaClass: "text-slate-600",
    headerBioClass: "text-slate-700",
    factPillClass: "border-slate-200 bg-white text-slate-700",
    primaryCtaClass: "bg-slate-900 hover:bg-slate-800 text-white",
    featuredLinkClass: "border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50 text-slate-900",
    linkBadgeClass: "bg-slate-100 text-slate-800 border-slate-200",
  },
};

export const DIGITAL_CARD_THEME_LIST: DigitalCardTheme[] = [
  DIGITAL_CARD_THEMES.slate,
  DIGITAL_CARD_THEMES.emerald,
  DIGITAL_CARD_THEMES.royal,
  DIGITAL_CARD_THEMES.amber,
  DIGITAL_CARD_THEMES.light,
];

export function resolveDigitalCardThemeKey(raw?: unknown): DigitalCardThemeKey | undefined {
  if (typeof raw !== "string") return undefined;
  const clean = raw.trim().toLowerCase() as DigitalCardThemeKey;
  return clean in DIGITAL_CARD_THEMES ? clean : undefined;
}

export function resolveDigitalCardTheme(raw?: unknown): DigitalCardTheme {
  const key = resolveDigitalCardThemeKey(raw);
  return DIGITAL_CARD_THEMES[key ?? "slate"];
}
