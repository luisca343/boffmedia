"use client"

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { useInGameFallback } from "@/components/smartrotom/behavior/media/useInGameFallback"
import { IDLE_PLAYER, IDLE_PROGRESS, useTubePlayer } from "../../_components/player/TubePlayerProvider"
import type { Chapter } from "../../_utils/chapters"
import { formatClock } from "../../_utils/youtube"
import { Button, CopyLinkButton, I, IconButton, ResumeNotice, cx } from "../../_components/ui"

export interface NativePlayerHandle {
  /** Seeks and keeps (or starts) playing. */
  seek(seconds: number): void
}

const FALLBACK_URL_ID = "mtb-fallback-url"
/** A player narrower than this hides the chapter title and the cinema button (D-32). */
const COMPACT_WIDTH = 600

function chapterIndexAt(chapters: Chapter[], time: number): number {
  let index = -1
  chapters.forEach((c, i) => {
    if (c.seconds <= time) index = i
  })
  return index
}

/** The chapter-segmented progress bar: played in accent, the rest in white at 28 %, one knob. Decorative; the range input over it is the control. */
function Segments({ chapters, time, duration }: { chapters: Chapter[]; time: number; duration: number }) {
  const bounds = duration > 0 ? chapters.filter((c) => c.seconds < duration) : []
  const starts = bounds.length > 0 && bounds[0].seconds > 0 ? [0, ...bounds.map((c) => c.seconds)] : bounds.map((c) => c.seconds)
  const edges = starts.length > 0 ? starts : [0]
  return (
    <div aria-hidden="true" className="flex h-5 items-center gap-1">
      {edges.map((start, i) => {
        const end = i + 1 < edges.length ? edges[i + 1] : duration
        const length = Math.max(0, end - start)
        const fraction = length > 0 ? Math.min(1, Math.max(0, (time - start) / length)) : 0
        const here = time >= start && (time < end || i === edges.length - 1)
        return (
          <span key={start} style={{ flex: `${length || 1} 1 0` }} className="relative h-[5px] rounded-[3px] bg-white/[0.28]">
            <span style={{ width: `${fraction * 100}%` }} className="absolute left-0 top-0 h-[5px] rounded-[3px] bg-mtb-accent" />
            {here && duration > 0 && (
              <span
                style={{ left: `${fraction * 100}%` }}
                className="absolute -top-[5px] -ml-[7px] h-[15px] w-[15px] rounded-full bg-mtb-ink"
              />
            )}
          </span>
        )
      })}
    </div>
  )
}

/**
 * MewTube's player: the official IFrame API with our own controls. The video
 * itself lives in the shell's persistent host (TubePlayerProvider), laid over
 * this box while the page is open, so leaving the page can dock it instead of
 * stopping it. A 16:9 box
 * capped by the window height; the strip has a native range for seeking (Arrows
 * move 5 s), play, mute and volume, time, the current chapter, speed,
 * captions (only when the video has tracks), cinema and fullscreen (only when
 * the browser allows it). Space and K toggle playback only when focus is on
 * the player itself, never in a field.
 */
export const NativePlayer = forwardRef<
  NativePlayerHandle,
  {
    videoId: string
    title: string
    poster?: string
    /** The channel name, for the mini player. */
    channel?: string
    chapters: Chapter[]
    cinema: boolean
    onCinema: () => void
    /** Called with the playback time whenever the whole second changes (the chapter tiles follow it). */
    onTime?: (seconds: number) => void
    /** The video as the device Historial draws it; visitors without a player get their visit recorded from it. */
    deviceSnapshot?: Record<string, unknown>
  }
>(function NativePlayer({ videoId, title, poster, channel, chapters, cinema, onCinema, onTime, deviceSnapshot }, ref) {
  const t = useTranslations("mewtube.player")
  const tg = useTranslations("mewtube.ingame")
  const td = useTranslations("mewtube.dock")
  const boxRef = useRef<HTMLDivElement>(null)
  const tubePlayer = useTubePlayer()
  const { attachSlot, detachSlot } = tubePlayer
  // Until this video is the provider's item (one layout effect away) the box shows an idle player.
  const live = tubePlayer.item?.id === videoId
  const player = live ? tubePlayer.player : IDLE_PLAYER
  const progress = live ? tubePlayer.progress : IDLE_PROGRESS
  const docked = live && tubePlayer.mode === "docked"
  const itemRef = useRef({ id: videoId, title, channel: channel ?? "", thumb: poster, deviceSnapshot })
  itemRef.current = { id: videoId, title, channel: channel ?? "", thumb: poster, deviceSnapshot }
  const [compact, setCompact] = useState(false)
  const [canFullscreen, setCanFullscreen] = useState(false)
  const fallback = useInGameFallback(player.ready, player.error)
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`

  // The box is the slot the host is laid over. Another video re-registers (the old one docks, then is replaced);
  // leaving the page docks a playing video and closes a paused one.
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    attachSlot(itemRef.current, el)
    return () => detachSlot(videoId, el)
  }, [videoId, attachSlot, detachSlot])
  // The snapshot for the dock fills in as the video's data arrives; a same-id registration only updates it.
  useLayoutEffect(() => {
    const el = boxRef.current
    if (el) attachSlot(itemRef.current, el)
  }, [title, channel, poster, deviceSnapshot, attachSlot])

  useImperativeHandle(ref, () => ({ seek: (s: number) => player.seek(s, true) }), [player])

  const second = Math.floor(player.time)
  useEffect(() => {
    onTime?.(second)
  }, [second, onTime])

  useEffect(() => {
    setCanFullscreen(typeof document !== "undefined" && document.fullscreenEnabled === true)
  }, [])

  useEffect(() => {
    const el = boxRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width <= COMPACT_WIDTH))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void tubePlayer.hostRef.current?.requestFullscreen?.()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    if (target.closest("button, input, select, textarea, a, [contenteditable='true']")) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === " " || e.key === "k" || e.key === "K") {
      e.preventDefault()
      player.toggle()
    } else if ((e.key === "f" || e.key === "F") && canFullscreen) {
      e.preventDefault()
      toggleFullscreen()
    } else if (e.key === "m" || e.key === "M") {
      e.preventDefault()
      player.toggleMute()
    }
  }

  const chapterIndex = chapterIndexAt(chapters, player.time)
  const current = formatClock(player.time)
  const total = formatClock(player.duration)
  const valueText =
    chapterIndex >= 0
      ? t("seekValueChapter", { current, total, n: chapterIndex + 1 })
      : t("seekValue", { current, total })

  return (
    <div className="flex flex-col items-center gap-3">
      {progress.resume !== null && player.time <= progress.resume + 1 && (
        <ResumeNotice seconds={progress.resume} onStartOver={progress.startOver} className="w-full" />
      )}
      {fallback && (
        <div className="box-border flex w-full flex-wrap items-center gap-x-5 gap-y-3 rounded-mtb-2xl bg-mtb-surface p-4">
          {poster && <img src={poster} alt="" className="aspect-video w-48 max-w-full rounded-mtb-md object-cover" />}
          <div className="flex min-w-0 flex-[1_1_280px] flex-col items-start gap-2">
            <h2 className="m-0 font-mtb-display text-mtb-h4 text-mtb-ink">{title}</h2>
            <p className="m-0 text-mtb-body text-mtb-ink-2">{tg("body")}</p>
            <p id={FALLBACK_URL_ID} className="m-0 select-all break-all text-mtb-meta text-mtb-ink-3">
              {watchUrl}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button href={watchUrl} external variant="accent">
                {tg("open")}
              </Button>
              <CopyLinkButton url={watchUrl} selectTargetId={FALLBACK_URL_ID} />
            </div>
          </div>
        </div>
      )}
      <div
        ref={boxRef}
        role="group"
        aria-label={t("region")}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className={cx(
          "pointer-events-none relative aspect-video w-[min(100%,calc((100vh/var(--mtb-zoom,1)_-_220px)*16/9))] max-h-mtb-player overflow-hidden rounded-mtb-2xl mtb-short:w-[min(100%,calc((100vh_-_216px)*16/9))] mtb-short:max-h-mtb-player-short",
          fallback && "hidden",
        )}
      >
        {docked && (
          <div className="absolute inset-0 grid place-items-center bg-black">
            {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
            <span className="relative text-mtb-small text-mtb-ink-2">{td("playing")}</span>
          </div>
        )}
        {!player.ready && poster && (
          <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        {!player.ready && !player.error && (
          <span role="status" className="absolute left-5 top-4 text-mtb-small text-mtb-ink-2">
            {t("loading")}
          </span>
        )}
        {player.error && (
          <span role="alert" className="absolute left-5 top-4 text-mtb-meta text-mtb-bad">
            {t("error")}
          </span>
        )}

        <div
          className={cx(
            "pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-mtb-bg",
            compact ? "px-2 pb-1.5" : "px-4 pb-2",
          )}
        >
          <div className="relative has-[:focus-visible]:rounded-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-mtb-accent-text">
            <Segments chapters={chapters} time={player.time} duration={player.duration} />
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(player.duration))}
              step={1}
              value={Math.min(Math.floor(player.time), Math.max(1, Math.floor(player.duration)))}
              disabled={!player.ready}
              aria-label={t("seek")}
              aria-valuetext={valueText}
              onChange={(e) => player.seek(Number(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                  e.preventDefault()
                  player.seek(player.time + 5)
                } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                  e.preventDefault()
                  player.seek(player.time - 5)
                }
              }}
              className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 focus-visible:outline-none"
            />
          </div>
          <div className={cx("flex flex-wrap items-center", compact ? "gap-0.5" : "gap-1")}>
            <IconButton label={player.playing ? t("pause") : t("play")} narrow={compact} onClick={player.toggle}>
              {player.playing ? <I.pause size={20} /> : <I.play size={20} />}
            </IconButton>
            <IconButton label={t("mute")} aria-pressed={player.muted} narrow={compact} onClick={player.toggleMute}>
              {player.muted ? <I.mute size={20} /> : <I.volume size={20} />}
            </IconButton>
            <label className="flex h-10 items-center px-1 max-[767px]:hidden">
              <span className="sr-only">{t("volume")}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={player.muted ? 0 : player.volume}
                onChange={(e) => player.setVolume(Number(e.target.value))}
                className={cx("m-0 h-8 cursor-pointer accent-mtb-accent", compact ? "w-14" : "w-20")}
              />
            </label>
            <span className={cx("whitespace-nowrap text-mtb-meta tabular-nums text-mtb-ink", compact ? "px-0.5" : "px-2")}>
              {current} <span className="text-mtb-ink-3">/ {total}</span>
            </span>
            {compact ? (
              <span className="min-w-0 flex-1" />
            ) : (
              <span className="min-w-0 flex-[1_1_0] truncate px-2 text-mtb-meta text-mtb-ink-2">
                {chapterIndex >= 0 ? t("chapterOf", { n: chapterIndex + 1, title: chapters[chapterIndex].label }) : ""}
              </span>
            )}
            <IconButton label={t("speed", { rate: player.rate })} wide onClick={player.cycleRate}>
              {player.rate}×
            </IconButton>
            {player.hasCaptions && (
              <IconButton label={t("captions")} aria-pressed={player.captionsOn} narrow={compact} onClick={player.toggleCaptions}>
                <I.captions size={20} />
              </IconButton>
            )}
            {!compact && (
              <IconButton label={t("cinema")} aria-pressed={cinema} onClick={onCinema}>
                <I.cinema size={20} />
              </IconButton>
            )}
            {!fallback && (
              <IconButton label={t("minimize")} aria-pressed={docked} narrow={compact} onClick={() => (docked ? tubePlayer.expand() : tubePlayer.dock())}>
                <I.mini size={20} />
              </IconButton>
            )}
            {canFullscreen && (
              <IconButton label={t("fullscreen")} narrow={compact} onClick={toggleFullscreen}>
                <I.fullscreen size={20} />
              </IconButton>
            )}
          </div>
        </div>
      </div>
    </div>
  )
})
