/**
 * The grammar's tone vocabulary resolved to PC's tone tokens (pc-ok/warn/bad/info alias the
 * green/amber/rose/violet role hues). Data carries tone NAMES; only this file maps them to
 * classes. Literal classes only — interpolation would not compile.
 */
export type Tone = "accent" | "ok" | "warn" | "bad" | "info" | "neutral"

export const TONE_TEXT: Record<Tone, string> = {
  accent: "text-pc-accent",
  ok: "text-pc-ok",
  warn: "text-pc-warn",
  bad: "text-pc-bad",
  info: "text-pc-info",
  neutral: "text-pc-fg-muted",
}

/** Lit skin: a full border/background/text trio, for `Button activeClass`. */
export const TONE_ACTIVE: Record<Tone, string> = {
  accent: "border-pc-accent bg-pc-accent/[.16] text-pc-accent",
  ok: "border-pc-ok bg-pc-ok/[.16] text-pc-ok",
  warn: "border-pc-warn bg-pc-warn/[.16] text-pc-warn",
  bad: "border-pc-bad bg-pc-bad/[.16] text-pc-bad",
  info: "border-pc-info bg-pc-info/[.16] text-pc-info",
  neutral: "border-pc-line-strong bg-pc-panel-2 text-pc-fg",
}

/** Saved views persisted a class string before tones were names; those read as info. */
export function toneOf(name: string | undefined): Tone {
  return name && name in TONE_TEXT ? (name as Tone) : "info"
}

/**
 * Chip skins. `Chip` carries its own border/text colour, and Tailwind emits `pc-*`
 * colours alphabetically, so a plain override would lose; `!` makes it win.
 */
export const TONE_CHIP: Record<Tone, string> = {
  accent: "!border-pc-accent !text-pc-accent",
  ok: "!border-pc-ok !text-pc-ok",
  warn: "!border-pc-warn !text-pc-warn",
  bad: "!border-pc-bad !text-pc-bad",
  info: "!border-pc-info !text-pc-info",
  neutral: "",
}
