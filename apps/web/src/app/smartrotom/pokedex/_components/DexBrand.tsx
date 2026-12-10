"use client"

import { useTranslations } from "next-intl"

/** What the eyes say: closed without signal, a blink on a new reading, wide for something rare or followed. */
export type EyesState = "normal" | "wide" | "shut" | "blink"

/**
 * The Pokédex mark: a dark rounded square with two light eyes. Decorative (aria-hidden): the band
 * readout and the Inicio sentences carry every state in words. `sm` is the same face small, on the
 * orange accent, for the voice line, the banner and a followed tile's corner.
 */
export function EyesMark({ state = "normal", size = "band" }: { state?: EyesState; size?: "band" | "sm" }) {
  const classes = ["pk-eyes", size === "sm" ? "pk-eyes-sm" : "", state === "wide" ? "is-wide" : "", state === "shut" ? "is-shut" : "", state === "blink" ? "is-blink" : ""]
  return (
    <span aria-hidden="true" className={classes.filter(Boolean).join(" ")}>
      <i />
      <i />
    </span>
  )
}

/** «Followed»: a small bookmark in the lighter orange. The eyes stay the app mark; this one says Siguiendo (the words sit on the tile, the button and the legend). */
export function FollowMark({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={`flex-none text-pk-primary-300 ${className}`}>
      <path d="M6 2.5h12a1 1 0 0 1 1 1V21.5l-7-5-7 5V3.5a1 1 0 0 1 1-1z" fill="currentColor" />
    </svg>
  )
}

/**
 * The Pokédex lockup in the orange band: the eyes, then the name in the Pokédex display face.
 * The name goes screen-reader-only when the band is compact. `compact` (the showcase) keeps only
 * the mark.
 */
export function DexBrand({ compact = false, eyes = "normal" }: { compact?: boolean; eyes?: EyesState }) {
  const t = useTranslations("pokedex")
  const name = t("home.masthead.title")
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <EyesMark state={eyes} />
      <span className={compact ? "sr-only" : "pk-compact:sr-only truncate font-pc-display text-[18px] font-bold leading-none text-pk-band-ink"}>{name}</span>
    </span>
  )
}
