"use client"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { useRotomUsername, useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"

/** Whose phone this is: the player's head and name, written on the wallpaper like the clock. */
export function HomeOwner() {
  const uuid = useRotomUuid()
  const name = useRotomUsername()
  const t = useTranslations("smartrotom.home")
  const [failed, setFailed] = useState(false)
  if (!uuid || !name) return null

  return (
    <div className="flex items-center gap-[1vw] text-ink">
      <div className="text-right">
        <p className="text-[clamp(0.875rem,1vw,1.125rem)] font-semibold text-shadow-border1">
          {t("owner")}
        </p>
        <p className="font-display text-[clamp(1.5rem,2.4vw,2.75rem)] font-bold leading-none text-shadow-border2">{name}</p>
      </div>
      {!failed && (
        // Square and uncut: a pixel face stays whole. The black frame matches the outlined text.
        <img
          src={`https://mc-heads.net/avatar/${uuid}`}
          alt=""
          width={72}
          height={72}
          onError={() => setFailed(true)}
          className="h-[clamp(3rem,4.5vw,5rem)] w-[clamp(3rem,4.5vw,5rem)] border-[3px] border-black [image-rendering:pixelated] shadow-[0_3px_0_rgba(0,0,0,0.35)]"
        />
      )}
    </div>
  )
}
