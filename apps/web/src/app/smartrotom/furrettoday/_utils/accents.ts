/**
 * The six spot colours of the magazine.
 *
 * An article's accent is DERIVED from its category (the API has no colour
 * field), so the value is data-driven — which means it can never be
 * interpolated into a class name (`bg-ft-${accent}` silently never compiles).
 * Every accent is therefore applied through one of the literal maps below.
 */
export type FtAccent =
  | "pink"
  | "cyan"
  | "yellow"
  | "purple"
  | "orange"
  | "lime";

export const FT_ACCENTS: readonly FtAccent[] = [
  "pink",
  "cyan",
  "yellow",
  "purple",
  "orange",
  "lime",
] as const;

/** Pill variants: meaning values, the six identity accents, and ink / paper. */
export type FtTone =
  | FtAccent
  | "ink"
  | "paper"
  | "accent"
  | "ok"
  | "warn"
  | "bad"
  | "info"
  | "neutral";

export const ACCENT_BG: Record<FtAccent, string> = {
  pink: "bg-ft-pink",
  cyan: "bg-ft-cyan",
  yellow: "bg-ft-yellow",
  purple: "bg-ft-purple",
  orange: "bg-ft-orange",
  lime: "bg-ft-lime",
};

export const ACCENT_BG_SOFT: Record<FtAccent, string> = {
  pink: "bg-ft-pink-soft",
  cyan: "bg-ft-cyan-soft",
  yellow: "bg-ft-yellow-soft",
  purple: "bg-ft-purple-soft",
  // No -soft token for these two; a low-alpha wash reads the same on paper.
  orange: "bg-ft-orange-soft",
  lime: "bg-ft-lime/25",
};

export const ACCENT_TEXT: Record<FtAccent, string> = {
  pink: "text-ft-pink-ink",
  cyan: "text-ft-cyan",
  yellow: "text-ft-yellow",
  purple: "text-ft-purple-ink",
  orange: "text-ft-orange",
  lime: "text-ft-lime",
};

export const ACCENT_BORDER: Record<FtAccent, string> = {
  pink: "border-ft-pink",
  cyan: "border-ft-cyan",
  yellow: "border-ft-yellow",
  purple: "border-ft-purple",
  orange: "border-ft-orange",
  lime: "border-ft-lime",
};

/**
 * Label colour on top of each accent fill. All six take ink: white on pink is
 * 3.5:1 and on purple 4.2:1, ink is 5.6:1 and 4.6:1.
 */
export const ACCENT_ON: Record<FtAccent, string> = {
  pink: "text-ft-ink",
  purple: "text-ft-ink",
  cyan: "text-ft-ink",
  yellow: "text-ft-ink",
  orange: "text-ft-ink",
  lime: "text-ft-ink",
};

/** Raw hex, for SVG fills and inline gradients where Tailwind cannot reach. */
export const ACCENT_HEX: Record<FtAccent, string> = {
  pink: "#ff2d87",
  cyan: "#00c4d4",
  yellow: "#ffd60a",
  purple: "#8b5cf6",
  orange: "#ff7a1a",
  lime: "#b3e63b",
};

export const FT_INK = "#0b0b0f";

/** The card / bubble white (same as Tailwind bg-white). */
export const FT_WHITE = "#ffffff";

/**
 * The comic-burst / hero-art palette: a base, the wash that pools in the
 * corner, and the halftone dot colour that reads on top of it.
 */
export const ACCENT_ART: Record<
  FtAccent,
  { bg: string; wash: string; dot: string }
> = {
  pink: { bg: "#ff2d87", wash: "#ffd60a", dot: FT_INK },
  cyan: { bg: "#00c4d4", wash: "#ff2d87", dot: FT_INK },
  yellow: { bg: "#ffd60a", wash: "#ff2d87", dot: FT_INK },
  purple: { bg: "#8b5cf6", wash: "#ffd60a", dot: FT_INK },
  orange: { bg: "#ff7a1a", wash: FT_INK, dot: "#ffffff" },
  lime: { bg: "#b3e63b", wash: FT_INK, dot: FT_INK },
};

/** The spot colour of each of the five fixed sections. */
const SECTION_ACCENT: Record<string, FtAccent> = {
  servidor: "pink",
  torneos: "cyan",
  comunidad: "yellow",
  guias: "lime",
  opinion: "purple",
};

/**
 * Accent of a section slug. Anything that is not one of the five (legacy free
 * text from an old mock) falls back to a stable hash so it still gets a colour.
 */
export function accentFor(seed: string | null | undefined): FtAccent {
  const key = (seed ?? "").trim().toLowerCase();
  if (SECTION_ACCENT[key]) return SECTION_ACCENT[key];
  return hashedAccent(key);
}

/**
 * Stable accent for free text. The same category must always print in the
 * same colour across the whole issue, so this hashes rather than cycling by
 * index — an article's colour must not change when a new one is published
 * above it.
 */
function hashedAccent(key: string): FtAccent {
  if (!key) return "pink";
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return FT_ACCENTS[hash % FT_ACCENTS.length];
}
