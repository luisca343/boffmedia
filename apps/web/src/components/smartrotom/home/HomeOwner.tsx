"use client"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { useRotomUsername, useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"

const HEAD = "h-[clamp(3rem,4.5vw,5rem)] w-[clamp(3rem,4.5vw,5rem)]"

/**
 * Whose phone this is: the player's head and name, written on the wallpaper like the clock.
 * The head's frame is there from the first paint, so the name never shifts: it pulses
 * while the skin loads, the face fades in, and a failed skin shows the name's initial.
 */
export function HomeOwner() {
  const uuid = useRotomUuid()
  const name = useRotomUsername()
  const t = useTranslations("smartrotom.home")
  const [head, setHead] = useState<"loading" | "ready" | "failed">("loading")
  if (!uuid || !name) return null

  return (
    <div className="flex items-center gap-[1vw] text-ink">
      <div className="text-right">
        <p className="text-[clamp(0.875rem,1vw,1.125rem)] font-semibold text-shadow-border1">
          {t("owner")}
        </p>
        <p className="font-display text-[clamp(1.5rem,2.4vw,2.75rem)] font-bold leading-none text-shadow-border2">{name}</p>
      </div>
      {/* Square and uncut: a pixel face stays whole. The black frame matches the outlined text. */}
      <div
        className={`relative grid shrink-0 place-items-center overflow-hidden border-[3px] border-black bg-white/30 shadow-[0_3px_0_rgba(0,0,0,0.35)] ${HEAD} ${
          head === "loading" ? "motion-safe:animate-pulse" : ""
        }`}
      >
        {head === "failed" ? (
          <span aria-hidden className="font-display text-[clamp(1.5rem,2.4vw,2.75rem)] font-bold leading-none text-shadow-border2">
            {name.charAt(0).toUpperCase()}
          </span>
        ) : (
          <img
            src={`https://mc-heads.net/avatar/${uuid}`}
            alt=""
            width={72}
            height={72}
            // A cached skin can finish before hydration, and then onLoad never fires.
            ref={(img) => {
              if (img?.complete && img.naturalWidth > 0) setHead((h) => (h === "loading" ? "ready" : h))
            }}
            onLoad={() => setHead("ready")}
            onError={() => setHead("failed")}
            className={`h-full w-full [image-rendering:pixelated] transition-opacity duration-300 ease-out ${
              head === "ready" ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
      </div>
    </div>
  )
}
