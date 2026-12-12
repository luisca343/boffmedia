// Category / palette keys shared by folders and tags. Classes are LITERAL
// strings (never `nt-c-${key}`) so the Tailwind JIT can see them.

export type ColorKey =
  | "primary"
  | "secondary"
  | "accent"
  | "success"
  | "warning"
  | "error"
  | "info";

export const COLOR_KEYS: ColorKey[] = [
  "primary",
  "secondary",
  "accent",
  "success",
  "warning",
  "error",
  "info",
];

// RGB triplets — for inline styles (avatars, graph, chip tints) and SVG.
export const COLOR_RGB: Record<ColorKey, string> = {
  primary: "249 115 22",
  secondary: "59 130 246",
  accent: "217 70 239",
  success: "16 185 129",
  warning: "245 158 11",
  error: "239 68 68",
  info: "139 92 246",
};

export const COLOR_TEXT: Record<ColorKey, string> = {
  primary: "text-nt-c-primary",
  secondary: "text-nt-c-secondary",
  accent: "text-nt-c-accent",
  success: "text-nt-c-success",
  warning: "text-nt-c-warning",
  error: "text-nt-c-error",
  info: "text-nt-c-info",
};

export function colorKey(value: string | null | undefined): ColorKey {
  return (COLOR_KEYS as string[]).includes(value ?? "")
    ? (value as ColorKey)
    : "primary";
}

export function rgbOf(value: string | null | undefined): string {
  const m = toMarkerKey(value);
  return m ? MARKERS[m].rgb : COLOR_RGB[colorKey(value)];
}

/** Deterministic hue from an arbitrary string (secondary-account / user tint). */
export function hashColor(seed: string): ColorKey {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return COLOR_KEYS[Math.abs(h) % COLOR_KEYS.length];
}

// ── Rotulador markers (D3) ────────────────────────────────────────────────────
// Six marker hues. Folders/tags store the key (m1..m6) in the existing varchar(32);
// a note's marker colour is stored as `documents.type` (0 none, 1..6).
export type MarkerKey = "m1" | "m2" | "m3" | "m4" | "m5" | "m6";

export const MARKER_KEYS: MarkerKey[] = ["m1", "m2", "m3", "m4", "m5", "m6"];

// Literal class strings so the Tailwind JIT can see them. `rgb` mirrors --nt-m1..6.
export const MARKERS: Record<MarkerKey, { rgb: string; bg: string; text: string }> = {
  m1: { rgb: "255 225 74", bg: "bg-nt-m1", text: "text-nt-m1" },
  m2: { rgb: "164 232 140", bg: "bg-nt-m2", text: "text-nt-m2" },
  m3: { rgb: "255 158 198", bg: "bg-nt-m3", text: "text-nt-m3" },
  m4: { rgb: "146 203 255", bg: "bg-nt-m4", text: "text-nt-m4" },
  m5: { rgb: "255 184 110", bg: "bg-nt-m5", text: "text-nt-m5" },
  m6: { rgb: "203 180 255", bg: "bg-nt-m6", text: "text-nt-m6" },
};

// D3: the seven legacy semantic keys, read as markers.
const LEGACY_TO_MARKER: Record<ColorKey, MarkerKey> = {
  primary: "m1",
  secondary: "m2",
  accent: "m3",
  success: "m4",
  warning: "m5",
  error: "m6",
  info: "m2",
};

/** Marker for a stored folder/tag colour (marker key or legacy key); null if neither. */
export function toMarkerKey(value: string | null | undefined): MarkerKey | null {
  if (!value) return null;
  if ((MARKER_KEYS as string[]).includes(value)) return value as MarkerKey;
  if (value in LEGACY_TO_MARKER) return LEGACY_TO_MARKER[value as ColorKey];
  return null;
}

/**
 * The highlighter stroke under a title (Rotulador). Reads `--dc` (an rgb() colour) from the element or an
 * ancestor; dark paper takes the same stroke at 32% so the light ink stays readable. Literal for the JIT.
 */
export const MARKER_STROKE =
  "underline decoration-[color:var(--dc)] decoration-[0.62em] underline-offset-[-0.24em] [text-decoration-skip-ink:none] [[data-theme=dark]_&]:decoration-[color:color-mix(in_srgb,var(--dc)_32%,transparent)]";

/** Note `type` (0 none, 1..6) -> marker key; null for none or out of range. */
export function markerOfType(type: number | null | undefined): MarkerKey | null {
  if (type == null || !Number.isInteger(type) || type < 1 || type > 6) return null;
  return MARKER_KEYS[type - 1];
}

/** Marker key (or null for none) -> note `type` to write. */
export function typeOfMarker(key: MarkerKey | null): number {
  return key ? MARKER_KEYS.indexOf(key) + 1 : 0;
}
