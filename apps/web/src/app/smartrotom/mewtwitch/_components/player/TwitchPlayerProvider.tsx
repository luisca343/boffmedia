"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { useTwitchPlayer } from "../../_hooks/useTwitchPlayer"
import { useStreamByLogin } from "../../_hooks/useTwitch"
import { IconButton, I, cx } from "../ui"
import { isLiveRoom, placeOver, sameBox, scaleBox, type Box } from "./dockGeometry"

/** The id of the one element the Twitch embed is mounted into. */
export const EMBED_TARGET_ID = "mtw-embed"

/** What the provider is playing: a live channel (clips and VODs are plain iframes and never dock). */
export interface PlayerItem {
  login: string
  name: string
  title: string
}

/** closed: nothing playing; slot: over the live room's player box; dock: in the mini-player. */
export type PlayerMode = "closed" | "slot" | "dock"

interface TwitchPlayerContextValue {
  item: PlayerItem | null
  mode: PlayerMode
  player: ReturnType<typeof useTwitchPlayer>
  /** The stream ended while the mini-player was docked. */
  ended: boolean
  pageSlot: HTMLElement | null
  dockWell: HTMLElement | null
  hostRef: RefObject<HTMLDivElement | null>
  /** Ref callbacks: the live room's picture box and the dock's picture well. */
  setPageSlot: (el: HTMLElement | null) => void
  setDockWell: (el: HTMLElement | null) => void
  /** Starts (or keeps) playing this channel. A different channel replaces the item: one audio source. */
  open: (item: PlayerItem) => void
  /** Stops and removes the embed. Docked inside the live room it only folds back into the room. */
  close: () => void
  dock: () => void
  expand: () => void
  fullscreen: () => void
  /** True the first time a stream id is claimed in this item's life: dock and expand do not record again. */
  claimRecord: (streamId: string) => boolean
}

const Ctx = createContext<TwitchPlayerContextValue | null>(null)

export function useTwitchPlayerHost(): TwitchPlayerContextValue {
  const value = useContext(Ctx)
  if (!value) throw new Error("useTwitchPlayerHost needs TwitchPlayerProvider")
  return value
}

/**
 * Owns the ONE Twitch embed of MewTwitch (D-54, S-88). The embed's iframe lives
 * in `TwitchPlayerHost`, a persistent element that is never reparented (moving
 * an iframe reloads it); the host is only repositioned over the current slot.
 */
export function TwitchPlayerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [item, setItemState] = useState<PlayerItem | null>(null)
  const [mode, setMode] = useState<PlayerMode>("closed")
  const [pageSlot, setPageSlot] = useState<HTMLElement | null>(null)
  const [dockWell, setDockWell] = useState<HTMLElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const itemRef = useRef<PlayerItem | null>(null)
  const recorded = useRef<string | null>(null)

  const stream = useStreamByLogin(item?.login ?? "", true)
  const ended = mode === "dock" && stream.isSuccess && !stream.data
  const player = useTwitchPlayer(item && !ended ? item.login : "", EMBED_TARGET_ID)
  const playing = player.ready && !player.paused

  const latest = useRef({ pathname, item, playing, mode })
  useEffect(() => {
    latest.current = { pathname, item, playing, mode }
  })

  const commitItem = useCallback((next: PlayerItem | null) => {
    itemRef.current = next
    setItemState(next)
  }, [])

  const closeAll = useCallback(() => {
    recorded.current = null
    commitItem(null)
    setMode("closed")
  }, [commitItem])

  // The slot appeared (the room opened or came back): the embed expands into it.
  // The slot went away: dock if it was playing and the room is not what we are on; otherwise close.
  useEffect(() => {
    if (pageSlot) {
      setMode("slot")
      return
    }
    const l = latest.current
    if (l.mode !== "slot") return
    if (l.item && l.playing && !isLiveRoom(l.pathname, l.item.login)) setMode("dock")
    else closeAll()
  }, [pageSlot, closeAll])

  // The stream ended while its room is the page: the room shows its own ended panel, so nothing stays docked.
  useEffect(() => {
    if (ended && item && isLiveRoom(pathname, item.login)) closeAll()
  }, [ended, item, pathname, closeAll])

  const open = useCallback(
    (next: PlayerItem) => {
      const cur = itemRef.current
      if (cur && cur.login.toLowerCase() === next.login.toLowerCase()) {
        if (cur.name !== next.name || cur.title !== next.title) commitItem(next)
        return
      }
      recorded.current = null
      commitItem(next)
    },
    [commitItem],
  )

  const close = useCallback(() => {
    const l = latest.current
    if (l.mode === "dock" && pageSlot && l.item && isLiveRoom(l.pathname, l.item.login) && !ended) setMode("slot")
    else closeAll()
  }, [pageSlot, ended, closeAll])

  const dock = useCallback(() => {
    if (itemRef.current) setMode("dock")
  }, [])

  const expand = useCallback(() => {
    if (pageSlot) setMode("slot")
  }, [pageSlot])

  const fullscreen = useCallback(() => {
    const host = hostRef.current
    if (!host) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void host.requestFullscreen?.()
  }, [])

  const claimRecord = useCallback((streamId: string) => {
    if (recorded.current === streamId) return false
    recorded.current = streamId
    return true
  }, [])

  const value = useMemo<TwitchPlayerContextValue>(
    () => ({
      item,
      mode,
      player,
      ended,
      pageSlot,
      dockWell,
      hostRef,
      setPageSlot,
      setDockWell,
      open,
      close,
      dock,
      expand,
      fullscreen,
      claimRecord,
    }),
    [item, mode, player, ended, pageSlot, dockWell, open, close, dock, expand, fullscreen, claimRecord],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/**
 * The persistent embed host: a sibling of <main>, fixed over whichever slot is
 * current (the room's picture box or the dock's well), cut to the scroller so a
 * slot scrolled under the bars never draws over them. It follows the slot every
 * frame (a rect read, written only when it changed), which also covers layout
 * shifts a ResizeObserver or a scroll listener would miss. In fullscreen it
 * carries its own small control bar, since the strip lives outside it.
 */
export function TwitchPlayerHost({ main }: { main: RefObject<HTMLElement | null> }) {
  const { item, mode, ended, pageSlot, dockWell, hostRef } = useTwitchPlayerHost()
  const target = mode === "dock" ? dockWell : mode === "slot" ? pageSlot : null
  const shown = !!item && mode !== "closed" && !(mode === "dock" && ended)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (!shown) {
      host.style.visibility = "hidden"
      return
    }
    if (!target) return
    let raf = 0
    let last: Box | null = null
    let lastKey = ""
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (document.fullscreenElement === host) {
        host.style.visibility = "visible"
        host.style.clipPath = "none"
        lastKey = ""
        return
      }
      const r = target.getBoundingClientRect()
      const slot: Box = {
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
      }
      const bounds =
        mode === "slot" && main.current
          ? (() => {
              const m = main.current.getBoundingClientRect()
              return {
                left: m.left,
                top: m.top,
                width: m.width,
                height: m.height,
              }
            })()
          : {
              left: 0,
              top: 0,
              width: window.innerWidth,
              height: window.innerHeight,
            }
      // Rects come back in screen px; on a big screen the app is zoomed (--mtw-zoom), so the px
      // written below get multiplied again. Work in the host's own px: the parent's drawn width
      // over its layout width is that zoom (1 everywhere else, browser zoom included).
      const parent = host.parentElement
      const z = parent?.offsetWidth ? parent.getBoundingClientRect().width / parent.offsetWidth : 1
      const p = placeOver(scaleBox(slot, z), scaleBox(bounds, z))
      const key = `${p.clip}|${p.hidden}`
      if (sameBox(last, p.box) && key === lastKey) return
      last = p.box
      lastKey = key
      host.style.left = `${p.box.left}px`
      host.style.top = `${p.box.top}px`
      host.style.width = `${p.box.width}px`
      host.style.height = `${p.box.height}px`
      host.style.clipPath = p.clip
      host.style.visibility = p.hidden ? "hidden" : "visible"
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [shown, target, mode, main, hostRef])

  return (
    <div
      ref={hostRef}
      data-mtw-embed-host=""
      // Docked, the host sits over the dock's black well (the aside is z-30), so it must paint above it.
      className={cx("group/host fixed left-0 top-0 bg-black", mode === "dock" ? "z-40" : "z-20")}
      style={{ visibility: "hidden", width: 0, height: 0 }}
    >
      <div
        id={EMBED_TARGET_ID}
        className="absolute inset-0 group-[:fullscreen]/host:bottom-12 [&>iframe]:h-full [&>iframe]:w-full"
      />
      <FullscreenBar />
    </div>
  )
}

function FullscreenBar() {
  const { player, fullscreen } = useTwitchPlayerHost()
  const t = useTranslations("mewtwitch.player")
  return (
    <div className="absolute inset-x-0 bottom-0 hidden h-12 items-center gap-1 bg-mtw-bg px-2 group-[:fullscreen]/host:flex">
      <IconButton label={player.paused ? t("play") : t("pause")} onClick={player.togglePlay}>
        {player.paused ? <I.play size={20} /> : <I.pause size={20} />}
      </IconButton>
      <IconButton label={player.muted ? t("unmute") : t("mute")} onClick={player.toggleMute}>
        {player.muted ? <I.mute size={20} /> : <I.volume size={20} />}
      </IconButton>
      <span className="flex-1" />
      <IconButton label={t("fullscreen")} onClick={fullscreen}>
        <I.fullscreen size={20} />
      </IconButton>
    </div>
  )
}
