"use client"

import Image from "next/image"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { ASSET, staticAsset } from "@/lib/assets"
import { Icon } from "./ui"
import type { ArTone } from "./ui"

export interface BoxArtProps {
  boxId: string
  size: number
  /** Legacy neon-era prop; the box colour now comes from the box itself. */
  tone?: ArTone
  className?: string
}

// The three boxes have a colour of their own (bx1-bx3); an unknown box takes the first.
const BOX_COLOUR: Record<string, string> = {
  trainer_box: "border-ar-bx1/70 bg-ar-bx1/20 text-ar-bx1",
  evolution_box: "border-ar-bx2/70 bg-ar-bx2/20 text-ar-bx2",
  battle_box: "border-ar-bx3/70 bg-ar-bx3/20 text-ar-bx3",
}

// Boxes with real artwork of their own. The evolution and battle files in `public/` are
// copies of the trainer chest, so they are not listed: those boxes show the coloured glyph
// until real art exists (add the box id here when it does).
const REAL_ART = new Set(["trainer_box"])

/**
 * Box artwork with the box glyph in the box's own colour as the fallback: used for any
 * box without real art (see REAL_ART) and when the picture fails to load.
 * See docs/smartrotom/deferred/arcade.md.
 */
export function BoxArt({ boxId, size, className }: BoxArtProps) {
  const t = useTranslations("arcade")
  const [broken, setBroken] = useState(false)
  const file = boxId.split(":")[1] || boxId

  if (broken || !REAL_ART.has(file)) {
    return (
      <div
        className={cn(
          "grid place-items-center rounded-lg border-2",
          BOX_COLOUR[file] ?? BOX_COLOUR.trainer_box,
          className,
        )}
        style={{ width: size, height: size }}
        role="img"
        aria-label={t("loot.boxArtAria")}
      >
        <Icon.Box s={Math.round(size * 0.55)} />
      </div>
    )
  }

  return (
    <Image
      alt=""
      width={size}
      height={size}
      src={staticAsset(ASSET.smartrotom.img, "apps/arcade/lootbox", `${file}.png`)}
      onError={() => setBroken(true)}
      style={{ imageRendering: "pixelated" }}
      className={className}
    />
  )
}
