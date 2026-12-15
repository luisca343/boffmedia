"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpRarity } from "../../_types/market.types"
import { RARITY_LABEL_KEY, RARITY_TEXT } from "../../_utils/rarity"

type Tone = "plain" | "ok" | "warn" | "bad" | "info" | "acc" | "line" | "gold" | "ink"

const TONE: Record<Tone, string> = {
  plain: "",
  ok: "wp-ok",
  warn: "wp-warn",
  bad: "wp-bad",
  info: "wp-info",
  acc: "wp-acc",
  line: "wp-line",
  gold: "wp-gold",
  ink: "wp-ink",
}

/** The pill: a status, a count, a tag. `tone` picks the tint; every tone keeps text AA on its fill. */
export function Chip({
  children,
  className,
  tone = "plain",
}: {
  children: ReactNode
  className?: string
  tone?: Tone
}) {
  return <span className={cn("wp-chip", TONE[tone], className)}>{children}</span>
}

/**
 * The rarity word. Text-only, no container — it is deliberately quieter than a boxed
 * badge, because on a grid of cards a boxed badge on every one turns into noise.
 * Colour alone carries the tier here, but never *only* colour: the word is always
 * spelled out.
 */
export function RarityBadge({ rarity, className }: { rarity: WpRarity; className?: string }) {
  const t = useTranslations("wigglypop")
  return <span className={cn("wp-rar", RARITY_TEXT[rarity], className)}>{t(RARITY_LABEL_KEY[rarity])}</span>
}

/**
 * The badges that sit ON a card's artwork (top-left stack). Loud on purpose — these
 * are the things a buyer scans a grid for.
 */
export function CornerBadge({
  variant,
  children,
  className,
}: {
  /** `shiny` and `legend` are identity badges (a card's two special marks); the rest are meaning. */
  variant: "shiny" | "legend" | "neutral" | "accent"
  children: ReactNode
  className?: string
}) {
  const VARIANT = {
    shiny: "wp-shiny",
    legend: "wp-legend",
    neutral: "",
    accent: "text-wp-accent-ink",
  } as const

  return <span className={cn("wp-tag", VARIANT[variant], className)}>{children}</span>
}
