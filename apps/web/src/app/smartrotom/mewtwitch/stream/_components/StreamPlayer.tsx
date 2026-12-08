"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useInGameFallback } from "@/components/smartrotom/behavior/media/useInGameFallback"
import { EMBED_HIDES_CONTROLS } from "../../_hooks/useTwitchPlayer"
import { liveClock, twitchThumb } from "../../_utils/twitch"
import { useTwitchPlayerHost } from "../../_components/player/TwitchPlayerProvider"
import { Button, CopyLinkButton, I, IconButton, LiveTag } from "../../_components/ui"

/** The clock ticks once a second; nothing else on the page re-renders with it. */
function useClock(startedAt?: string): string {
  const [clock, setClock] = useState(() => liveClock(startedAt))
  useEffect(() => {
    setClock(liveClock(startedAt))
    const id = setInterval(() => setClock(liveClock(startedAt)), 1000)
    return () => clearInterval(id)
  }, [startedAt])
  return clock
}

/**
 * The live player (S-40, D-17): Twitch's embed driven through its script, in a
 * 16:9 box capped at `max-h-mtw-player` under a 3 px live tally. The embed itself
 * belongs to TwitchPlayerProvider (D-54): this box only registers its picture
 * area as the slot the persistent host is placed over, so leaving the room docks
 * the same iframe instead of reloading it. The live tag and
 * the viewer tag sit above it (pointer-events none); the 48 px strip below the
 * picture is ours: Pausa, Volumen, the live clock, Calidad, Pantalla completa.
 */
export function StreamPlayer({
  channel,
  title,
  name,
  viewers,
  startedAt,
  poster,
}: {
  channel: string
  title: string
  /** The channel's display name, for the mini-player. */
  name: string
  viewers: number
  startedAt?: string
  poster?: string
}) {
  const t = useTranslations("mewtwitch.player")
  const ti = useTranslations("mewtwitch.ingame")
  const tl = useTranslations("mewtwitch.tag")
  const td = useTranslations("mewtwitch.dock")
  const { number } = useFormat()
  const tp = useTwitchPlayerHost()
  const { open, close, setPageSlot, dock, mode } = tp
  const p = tp.player
  const clock = useClock(startedAt)
  // Sticky per channel: once the fallback shows, closing the embed must not flip it back.
  const [fallbackFor, setFallbackFor] = useState<string | null>(null)
  const raw = useInGameFallback(p.ready, p.failed) || p.failed
  useEffect(() => {
    if (raw) setFallbackFor(channel)
  }, [raw, channel])
  const showFallback = fallbackFor === channel
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  // Depends on the item's own fields only: a re-render must never reopen what the dock just closed.
  useEffect(() => {
    if (showFallback) closeRef.current()
    else open({ login: channel, name, title })
  }, [showFallback, channel, name, title, open])
  const url = `https://www.twitch.tv/${channel.toLowerCase()}`
  const strip = EMBED_HIDES_CONTROLS && !showFallback

  return (
    <div className="flex justify-center">
      <div className="relative box-border aspect-video max-h-mtw-player w-[min(100%,calc((100vh/var(--mtw-zoom,1)_-_220px)*16/9))] overflow-hidden border-t-mtw-tally border-t-mtw-live bg-black">
        {showFallback ? (
          <div className="absolute inset-0 flex items-center gap-4 overflow-y-auto p-4">
            {poster && (
              <img
                src={twitchThumb(poster, 640, 360)}
                alt=""
                className="hidden aspect-video w-48 shrink-0 bg-mtw-select object-cover min-[640px]:block"
              />
            )}
            <div className="flex min-w-0 flex-col items-start gap-3">
              <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{ti("title")}</h2>
              <p className="m-0 max-w-[520px] text-mtw-body text-mtw-ink-2">{title}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" href={url} external>
                  {ti("open")}
                </Button>
                <CopyLinkButton url={url} selectTargetId="mtw-fallback-url" />
              </div>
              <span id="mtw-fallback-url" className="select-all break-all font-mtw-mono text-mtw-num text-mtw-ink-2">
                {url}
              </span>
            </div>
          </div>
        ) : (
          <div ref={setPageSlot} className={`absolute inset-x-0 top-0 ${strip ? "bottom-12" : "bottom-0"}`}>
            {/* Docked from the room: say where the picture went instead of a bare black box (as MewTube does). */}
            {mode === "dock" && (
              <div className="absolute inset-0 grid place-items-center">
                {poster && (
                  <img
                    src={twitchThumb(poster, 640, 360)}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-30"
                  />
                )}
                <span className="relative text-mtw-meta text-mtw-ink-2">{td("inDock")}</span>
              </div>
            )}
          </div>
        )}
        <div className="pointer-events-none absolute left-3 top-3 z-30 flex items-center gap-2">
          <LiveTag>{tl("live")}</LiveTag>
          {!EMBED_HIDES_CONTROLS && clock && (
            <span className="inline-flex h-[22px] items-center bg-mtw-bg px-2 font-mtw-mono text-mtw-num text-mtw-live-text">
              {t("onAir", { clock })}
            </span>
          )}
        </div>
        <span className="pointer-events-none absolute right-3 top-3 z-30 inline-flex h-[22px] items-center bg-mtw-bg px-2 font-mtw-mono text-mtw-num font-semibold text-mtw-ink">
          {t("viewing", { count: viewers, display: number(viewers) })}
        </span>
        {strip && (
          <div className="absolute inset-x-0 bottom-0 flex h-12 items-center gap-1 bg-mtw-bg px-2">
            <IconButton
              label={p.paused ? t("play") : t("pause")}
              onClick={p.togglePlay}
              className="focus-visible:outline-offset-[-2px]"
            >
              {p.paused ? <I.play size={20} /> : <I.pause size={20} />}
            </IconButton>
            <IconButton
              label={p.muted ? t("unmute") : t("mute")}
              onClick={p.toggleMute}
              className="focus-visible:outline-offset-[-2px]"
            >
              {p.muted ? <I.mute size={20} /> : <I.volume size={20} />}
            </IconButton>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={p.muted ? 0 : p.volume}
              onChange={(e) => p.setVolume(Number(e.target.value))}
              aria-label={t("volume")}
              className="hidden h-8 w-20 accent-mtw-pick min-[640px]:block"
            />
            <span className="whitespace-nowrap px-2 font-mtw-mono text-mtw-num text-mtw-live-text">
              {clock ? t("onAir", { clock }) : ""}
            </span>
            <span className="flex-1" />
            <IconButton
              label={t("quality", { level: p.quality })}
              wide
              onClick={p.cycleQuality}
              className="focus-visible:outline-offset-[-2px]"
            >
              {p.quality}
            </IconButton>
            <IconButton
              label={mode === "dock" ? td("backToLive") : t("pip")}
              onClick={mode === "dock" ? tp.expand : dock}
              className="focus-visible:outline-offset-[-2px]"
            >
              <I.pip size={20} />
            </IconButton>
            <IconButton label={t("fullscreen")} onClick={tp.fullscreen} className="focus-visible:outline-offset-[-2px]">
              <I.fullscreen size={20} />
            </IconButton>
          </div>
        )}
      </div>
    </div>
  )
}
