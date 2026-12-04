"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { RARITY, rarityVars } from "./events-util"

// Tier plate (bronze…diamond): a struck-metal tag — the metal's own sheen as
// the fill, engraved dark text, tag-cut clip. The one rarity mark for
// achievements, trophies and medals; unknown tiers fall back to a quiet tag.
export function RarityTag({ rarity, size = "md", className }: { rarity: string; size?: "sm" | "md"; className?: string }) {
  const t = useTranslations("logros.rarity")
  const key = (rarity || "").toLowerCase()
  const known = key in RARITY
  const label = known ? t(key as "bronze" | "silver" | "gold" | "platinum" | "diamond") : rarity
  return (
    <span
      style={rarityVars(key) as React.CSSProperties | undefined}
      className={cn(
        "inline-flex flex-none items-center font-mono font-bold uppercase tracking-caps-wide",
        size === "sm" ? "px-1.5 py-1 text-9/none" : "px-2 py-[0.3125rem] text-10/none",
        known
          ? // Sheen: light edge top-left, body, darker fold bottom-right, plus a
            // thin bright band — reads as metal, not as a flat colour chip.
            "border border-solid border-[color:var(--rd)] text-[color:var(--rink)] [background:linear-gradient(115deg,transparent_38%,color-mix(in_srgb,var(--rl)_70%,transparent)_46%,transparent_54%),linear-gradient(160deg,var(--rl),var(--rc)_48%,var(--rd))] [--cut-line:var(--rd)]"
          : "border border-solid border-line-2 bg-panel-2 text-txt-muted [--cut-line:var(--line-2)]",
        "cut cut-edge-slant [--cut:4px]",
        className,
      )}
    >
      {label}
    </span>
  )
}
