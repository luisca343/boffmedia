"use client"

import { useCallback, useEffect, useRef, useState, type RefObject } from "react"

/** The slice of the YouTube IFrame Player API MewTube drives. Our controls, their player (ToS-compliant). */
interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  /** -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued. */
  getPlayerState?(): number
  setVolume(v: number): void
  getVolume(): number
  mute(): void
  unMute(): void
  isMuted(): boolean
  setPlaybackRate(rate: number): void
  getPlaybackRate(): number
  getAvailablePlaybackRates(): number[]
  loadModule?(name: string): void
  unloadModule?(name: string): void
  getOption?(module: string, option: string): unknown
  setOption?(module: string, option: string, value: unknown): void
  destroy?(): void
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: unknown) => YTPlayer
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number }
}
declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiReady: Promise<void> | null = null
function loadApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  if (window.YT?.Player) return Promise.resolve()
  if (apiReady) return apiReady
  apiReady = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve()
    }
    const s = document.createElement("script")
    s.src = "https://www.youtube.com/iframe_api"
    s.async = true
    document.head.appendChild(s)
  })
  return apiReady
}

export interface PlayerApi {
  ready: boolean
  playing: boolean
  /** Seconds played. */
  time: number
  /** Seconds in total; 0 until the player knows. */
  duration: number
  muted: boolean
  /** 0 to 100. */
  volume: number
  rate: number
  rates: number[]
  /** True once the video reports caption tracks. */
  hasCaptions: boolean
  captionsOn: boolean
  /** The player failed to load or to play the video (removed, private, not embeddable). */
  error: boolean
  /** The last jump made through `seek` (target in seconds, `at` = Date.now()); null before any. The watch-progress saver reads it. */
  lastSeek: { to: number; at: number } | null
  toggle: () => void
  seek: (seconds: number, resume?: boolean) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  cycleRate: () => void
  toggleCaptions: () => void
}

/**
 * Owns one IFrame API instance for `videoId`, mounted into `hostRef`, and
 * mirrors its state (ready, playing, time, duration, volume, mute, rate,
 * caption tracks, error) for the controls. A fresh child element is created
 * per video because `destroy()` removes the node the API was given.
 */
export function useYouTubePlayer(videoId: string, hostRef: RefObject<HTMLDivElement | null>): PlayerApi {
  const playerRef = useRef<YTPlayer | null>(null)
  const playingRef = useRef(false)
  /** A jump asked for before the video ever played; applied when playback starts, so the poster stays. */
  const pendingRef = useRef<number | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolumeState] = useState(100)
  const [rate, setRate] = useState(1)
  const [rates, setRates] = useState<number[]>([1])
  const [tracks, setTracks] = useState<string[]>([])
  const [captionsOn, setCaptionsOn] = useState(false)
  const [error, setError] = useState(false)
  const [lastSeek, setLastSeek] = useState<{ to: number; at: number } | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let poll: ReturnType<typeof setInterval> | undefined
    setReady(false)
    setPlaying(false)
    // The hook lives in the shell, so it outlives a video: a destroyed player
    // sends no last "paused", and a stale true would turn the next Play into Pause.
    playingRef.current = false
    pendingRef.current = null
    setTime(0)
    setDuration(0)
    setTracks([])
    setCaptionsOn(false)
    setError(false)
    setLastSeek(null)
    // No video (the mini player was closed): nothing to mount, the state above is back to idle.
    if (!videoId) return

    const probeCaptions = (p: YTPlayer) => {
      try {
        const list = p.getOption?.("captions", "tracklist")
        const codes = Array.isArray(list) ? list.map((x) => String((x as { languageCode?: string }).languageCode ?? "")) : []
        setTracks(codes.filter(Boolean))
      } catch {
        setTracks([])
      }
    }

    void loadApi().then(() => {
      if (cancelled || !window.YT) return
      const mount = document.createElement("div")
      host.appendChild(mount)
      playerRef.current = new window.YT.Player(mount, {
        videoId,
        playerVars: { controls: 0, modestbranding: 1, rel: 0, playsinline: 1, fs: 0, disablekb: 1 },
        events: {
          onReady: (e: { target: YTPlayer }) => {
            if (cancelled) return
            const p = e.target
            setReady(true)
            setDuration(p.getDuration())
            setVolumeState(p.getVolume())
            setMuted(p.isMuted())
            setRates(p.getAvailablePlaybackRates?.() ?? [1])
            p.loadModule?.("captions")
          },
          onStateChange: (e: { data: number; target: YTPlayer }) => {
            const isPlaying = e.data === window.YT?.PlayerState.PLAYING
            if (isPlaying && pendingRef.current !== null) {
              e.target.seekTo(pendingRef.current, true)
              pendingRef.current = null
            }
            playingRef.current = isPlaying
            setPlaying(isPlaying)
            if (isPlaying) probeCaptions(e.target)
          },
          onApiChange: (e: { target: YTPlayer }) => probeCaptions(e.target),
          onPlaybackRateChange: (e: { data: number }) => setRate(e.data),
          onError: () => setError(true),
        },
      })
      poll = setInterval(() => {
        const p = playerRef.current
        if (!p || typeof p.getCurrentTime !== "function") return
        if (pendingRef.current === null) setTime(p.getCurrentTime())
        const d = p.getDuration()
        if (d) setDuration(d)
        setMuted(p.isMuted())
        setVolumeState(p.getVolume())
      }, 250)
    })

    return () => {
      cancelled = true
      if (poll) clearInterval(poll)
      playerRef.current?.destroy?.()
      playerRef.current = null
      host.replaceChildren()
    }
  }, [videoId, hostRef])

  const toggle = useCallback(() => {
    const p = playerRef.current
    if (!p) return
    if (playingRef.current) p.pauseVideo()
    else p.playVideo()
  }, [])

  const seek = useCallback((seconds: number, resume = false) => {
    const p = playerRef.current
    if (!p) return
    const d = p.getDuration()
    const to = Math.max(0, d > 0 ? Math.min(seconds, d) : seconds)
    setTime(to)
    setLastSeek({ to, at: Date.now() })
    // The IFrame API starts playback when seekTo hits a video that never
    // started (unstarted or cued), and pausing it there leaves a black frame.
    // A jump that did not ask to play, such as resuming from history on open,
    // is kept until playback starts: the poster stays and the clock shows it.
    const state = p.getPlayerState?.()
    if (!resume && (state === -1 || state === 5)) {
      pendingRef.current = to
      return
    }
    pendingRef.current = null
    p.seekTo(to, true)
    if (resume) p.playVideo()
  }, [])

  const setVolume = useCallback((v: number) => {
    const p = playerRef.current
    if (!p) return
    p.setVolume(v)
    if (v > 0 && p.isMuted()) p.unMute()
    setVolumeState(v)
    setMuted(p.isMuted())
  }, [])

  const toggleMute = useCallback(() => {
    const p = playerRef.current
    if (!p) return
    if (p.isMuted()) p.unMute()
    else p.mute()
    setMuted(p.isMuted())
  }, [])

  const cycleRate = useCallback(() => {
    const p = playerRef.current
    if (!p) return
    const list = p.getAvailablePlaybackRates?.() ?? [1]
    const next = list[(list.indexOf(p.getPlaybackRate()) + 1) % list.length] ?? 1
    p.setPlaybackRate(next)
    setRate(next)
  }, [])

  const toggleCaptions = useCallback(() => {
    const p = playerRef.current
    if (!p || tracks.length === 0) return
    if (captionsOn) {
      p.setOption?.("captions", "track", {})
      setCaptionsOn(false)
    } else {
      p.loadModule?.("captions")
      p.setOption?.("captions", "track", { languageCode: tracks[0] })
      setCaptionsOn(true)
    }
  }, [tracks, captionsOn])

  return {
    ready,
    playing,
    time,
    duration,
    muted,
    volume,
    rate,
    rates,
    hasCaptions: tracks.length > 0,
    captionsOn,
    error,
    lastSeek,
    toggle,
    seek,
    setVolume,
    toggleMute,
    cycleRate,
    toggleCaptions,
  }
}
