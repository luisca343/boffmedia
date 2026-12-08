"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { useInGameFallback } from "@/components/smartrotom/behavior/media/useInGameFallback"
import { twitchThumb } from "../_utils/twitch"
import { Button, CopyLinkButton } from "./ui"

/**
 * An embedded clip or past broadcast (S-45): the same capped 16:9 box as the live
 * player (`max-h-mtw-player`) under a `mtw-pending` bar instead of the live tally.
 * `src(host)` builds the embed URL with parent = the page's host. In the game,
 * if the embed has not loaded 10 s after mount, the in-game fallback shows
 * (thumbnail, title, the Twitch link, Copiar enlace).
 */
export function PlayerFrame({
  src,
  title,
  thumb,
  href,
}: {
  src: (host: string) => string
  title: string
  thumb?: string
  href: string
}) {
  const ti = useTranslations("mewtwitch.ingame")
  const [host, setHost] = useState("")
  const [loaded, setLoaded] = useState(false)
  useEffect(() => setHost(window.location.hostname), [])
  const fallback = useInGameFallback(loaded, false)

  return (
    <div className="flex justify-center">
      <div className="relative box-border aspect-video max-h-mtw-player w-[min(100%,calc((100vh/var(--mtw-zoom,1)_-_220px)*16/9))] overflow-hidden border-t-mtw-tally border-t-mtw-pending bg-black">
        {fallback ? (
          <div className="absolute inset-0 flex items-center gap-4 overflow-y-auto p-4">
            {thumb && (
              <img
                src={twitchThumb(thumb, 640, 360)}
                alt=""
                className="hidden aspect-video w-48 shrink-0 bg-mtw-select object-cover min-[640px]:block"
              />
            )}
            <div className="flex min-w-0 flex-col items-start gap-3">
              <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{ti("title")}</h2>
              <p className="m-0 max-w-[520px] text-mtw-body text-mtw-ink-2">{title}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" href={href} external>
                  {ti("open")}
                </Button>
                <CopyLinkButton url={href} selectTargetId="mtw-fallback-url" />
              </div>
              <span id="mtw-fallback-url" className="select-all break-all font-mtw-mono text-mtw-num text-mtw-ink-2">
                {href}
              </span>
            </div>
          </div>
        ) : (
          host && (
            <iframe
              src={src(host)}
              title={title}
              allowFullScreen
              onLoad={() => setLoaded(true)}
              className="absolute inset-0 h-full w-full border-0"
            />
          )
        )}
      </div>
    </div>
  )
}
