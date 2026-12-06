import type { IconName } from "./icon"

/** The one status vocabulary shared by Badge, Banner, Toast, ConfirmDialog,
 *  StatChip, IconBox and Stats. Class strings are written out in full so
 *  Tailwind's JIT sees every one of them. */
export type Tone = "accent" | "ok" | "warn" | "bad" | "info" | "neutral"

export const TONES = ["accent", "ok", "warn", "bad", "info", "neutral"] as const satisfies readonly Tone[]

export interface ToneStyle {
  /** Foreground on a panel (icons, values). */
  fg: string
  /** Foreground on the tint (badge text). */
  ink: string
  /** Tinted fill. */
  tint: string
  /** Solid bar fill (LeadBar). */
  bar: string
  /** Top rule colour (StatChip). */
  rule: string
  /** CSS colour for inline styles (color-mix). */
  cssVar: string
}

export const TONE_STYLE: Record<Tone, ToneStyle> = {
  accent: {
    fg: "text-accent",
    ink: "text-accent-fg",
    tint: "bg-accent-tint",
    bar: "bg-accent",
    rule: "border-t-accent",
    cssVar: "var(--accent)",
  },
  ok: {
    fg: "text-ok",
    ink: "text-ok-fg",
    tint: "bg-ok-tint",
    bar: "bg-ok",
    rule: "border-t-ok",
    cssVar: "var(--ok)",
  },
  warn: {
    fg: "text-warn",
    ink: "text-warn-fg",
    tint: "bg-warn-tint",
    bar: "bg-warn",
    rule: "border-t-warn",
    cssVar: "var(--warn)",
  },
  bad: {
    fg: "text-bad",
    ink: "text-bad-fg",
    tint: "bg-bad-tint",
    bar: "bg-bad",
    rule: "border-t-bad",
    cssVar: "var(--bad)",
  },
  info: {
    fg: "text-info",
    ink: "text-info-fg",
    tint: "bg-info-tint",
    bar: "bg-info",
    rule: "border-t-info",
    cssVar: "var(--info)",
  },
  neutral: {
    fg: "text-txt-muted",
    ink: "text-neutral-fg",
    tint: "bg-neutral-tint",
    bar: "bg-line-dim",
    rule: "border-t-line-2",
    cssVar: "var(--line-dim)",
  },
}

/** Default glyph per tone (alerts, toasts). */
export const toneIcon: Record<Tone, IconName> = {
  accent: "info",
  ok: "check",
  warn: "alert",
  bad: "alert",
  info: "info",
  neutral: "info",
}
