"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"
import { useWatchProgress, type WatchProgress } from "../../_hooks/useWatchProgress"
import { useYouTubePlayer, type PlayerApi } from "../../_hooks/useYouTubePlayer"
import { DOCK_INITIAL, dockReducer, type DockMode, type PlayerItem } from "../../_utils/playerDock"

/** What a watch page sees before its video is the provider's item: nothing loaded, every control a no-op. */
export const IDLE_PLAYER: PlayerApi = {
  ready: false,
  playing: false,
  time: 0,
  duration: 0,
  muted: false,
  volume: 100,
  rate: 1,
  rates: [1],
  hasCaptions: false,
  captionsOn: false,
  error: false,
  lastSeek: null,
  toggle: () => {},
  seek: () => {},
  setVolume: () => {},
  toggleMute: () => {},
  cycleRate: () => {},
  toggleCaptions: () => {},
}
export const IDLE_PROGRESS: WatchProgress = { resume: null, startOver: () => {} }

interface TubePlayerContextValue {
  item: PlayerItem | null
  mode: DockMode
  /** The persistent host the IFrame player mounts into; never reparented. */
  hostRef: RefObject<HTMLDivElement | null>
  /** The watch page's player box the host sits over, or null. */
  slotEl: HTMLElement | null
  player: PlayerApi
  progress: WatchProgress
  /** The watch page opens: `el` is where the video shows. A different id replaces the item. */
  attachSlot: (item: PlayerItem, el: HTMLElement) => void
  /** The watch page goes away: dock if playing, close otherwise. */
  detachSlot: (id: string, el: HTMLElement) => void
  dock: () => void
  /** Back over the slot; no-op without one (the caller navigates instead). */
  expand: () => void
  close: () => void
}

const Ctx = createContext<TubePlayerContextValue | null>(null)

export function useTubePlayer(): TubePlayerContextValue {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error("useTubePlayer needs a TubePlayerProvider")
  return ctx
}

/**
 * Owns MewTube's one player (plan D-54): the IFrame instance, the current item
 * and the progress saver. Mounted by TubeShell above both the host and <main>,
 * so docked playback keeps running and saving across the app's routes.
 */
export function TubePlayerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(dockReducer, DOCK_INITIAL)
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null)
  const slotRef = useRef<HTMLElement | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const videoId = state.item?.id ?? ""
  const player = useYouTubePlayer(videoId, hostRef)
  const progress = useWatchProgress(videoId, player, { deviceSnapshot: state.item?.deviceSnapshot })

  // The cleanup of a leaving watch page asks "was it playing?": the last committed answer.
  const playingRef = useRef(false)
  useEffect(() => {
    playingRef.current = player.playing
  }, [player.playing])

  const attachSlot = useCallback((item: PlayerItem, el: HTMLElement) => {
    slotRef.current = el
    setSlotEl(el)
    dispatch({ type: "slot", item })
  }, [])
  const detachSlot = useCallback((id: string, el: HTMLElement) => {
    if (slotRef.current === el) {
      slotRef.current = null
      setSlotEl(null)
    }
    dispatch({ type: "slotLost", playing: playingRef.current, id })
  }, [])
  const dock = useCallback(() => dispatch({ type: "dock" }), [])
  const expand = useCallback(() => {
    if (slotRef.current) dispatch({ type: "expand" })
  }, [])
  // Cerrar on the video's own page would leave its box with no player at all:
  // there it stops the sound and folds the player back into the page instead.
  const { toggle } = player
  const close = useCallback(() => {
    const slot = slotRef.current
    if (!slot) {
      dispatch({ type: "close" })
      return
    }
    if (playingRef.current) toggle()
    dispatch({ type: "expand" })
    if (slot.tabIndex >= 0) slot.focus({ preventScroll: true })
  }, [toggle])

  const value = useMemo<TubePlayerContextValue>(
    () => ({
      item: state.item,
      mode: state.mode,
      hostRef,
      slotEl,
      player,
      progress,
      attachSlot,
      detachSlot,
      dock,
      expand,
      close,
    }),
    [state, slotEl, player, progress, attachSlot, detachSlot, dock, expand, close],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
