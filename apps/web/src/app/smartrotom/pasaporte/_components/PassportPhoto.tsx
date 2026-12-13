"use client"

// PAPER. The photograph tipped into the identity page and into the carné.

import { useTranslations } from "next-intl"
import { useState } from "react"
import { cn } from "@/lib/utils"

/**
 * The holder's REAL Minecraft skin, rendered full-body from their uuid.
 *
 * `mc-heads.net` is what the rest of SmartRotom already renders players with — ChatApp's
 * avatars, the call overlay, Gobierno's skin admin — so the passport uses it rather than
 * introducing a second service. It renders on demand from the uuid: there is no stored asset
 * and nothing to fake.
 *
 * If the full-body render fails, try the avatar for the same UUID. If both fail,
 * the frame stays EMPTY. Never fall back to a drawn
 * figure: a passport carrying a stranger's face is worse than one carrying none.
 * An unphotographed holder gets "SIN FOTOGRAFÍA", which is what a registry would
 * actually print.
 *
 * Not `next/image`: the render already comes back at the requested size, and the optimiser
 * would resample pixel art.
 */
export function PassportPhoto({
  uuid,
  size = 104,
  className,
}: {
  uuid?: string | null
  size?: number
  className?: string
}) {
  const t = useTranslations("pasaporte")
  const [failure, setFailure] = useState<{ uuid: string; renders: number }>()
  const failedRenders = failure?.uuid === uuid ? failure?.renders ?? 0 : 0

  if (!uuid || failedRenders >= 2) {
    return (
      <div
        style={{ width: size, height: Math.round(size * 1.2) }}
        className={cn(
          "mx-auto grid place-items-center rounded-[3px] border border-dashed border-ps-ink/22 bg-ps-paper-2",
          className,
        )}
      >
        <span className="px-1 text-center font-ps-mono text-[0.6875rem] uppercase leading-[1.3] tracking-[.08em] text-ps-ink-faint">
          {t.rich("passportPhoto.missing", { br: () => <br /> })}
        </span>
      </div>
    )
  }

  const body = failedRenders === 0
  return (
    <img
      // 2× so the skin stays crisp on a retina counter.
      src={`https://mc-heads.net/${body ? "body" : "avatar"}/${encodeURIComponent(uuid)}/${size * 2}`}
      alt={t("passportPhoto.alt")}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailure({ uuid, renders: failedRenders + 1 })}
      // The frame keeps its height while the render is still on its way (mc-heads answers in a
      // second or two): without a ratio an unloaded <img> is 0 px tall and the photo shows as an
      // empty pill. The body render (5:12) is cropped to its top half, an ID-photo head and
      // shoulders; the avatar fallback is square.
      style={{ imageRendering: "pixelated", maxWidth: size, aspectRatio: body ? "5 / 6" : "1 / 1" }}
      className={cn("mx-auto block h-auto w-full object-cover object-top", className)}
    />
  )
}
