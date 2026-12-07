"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Drives Twitch's own player (their player, our chrome: ToS-compliant) through
 * the embed script, so MewTwitch's 48 px strip can control it (D-17). One instance
 * lives in TwitchPlayerProvider (D-54): the room, the strip and the mini-player
 * all drive that one embed.
 */

/**
 * Set from the embed's `controls` option, which hides Twitch's own bar. It could
 * not be confirmed against the live embed when this was written (a render check
 * needs a channel that is live); if Twitch ignores the option the player shows two
 * sets of controls, and flipping this to false keeps Twitch's controls and
 * shows only the live clock (D-17, S-40).
 */
export const EMBED_HIDES_CONTROLS = true

const EMBED_SRC = "https://embed.twitch.tv/embed/v1.js"

interface Quality {
  name: string
  group?: string
}

interface TwitchPlayerInstance {
  play(): void
  pause(): void
  setMuted(muted: boolean): void
  getMuted(): boolean
  setVolume(volume: number): void
  getVolume(): number
  getQualities(): Quality[]
  getQuality(): string
  setQuality(name: string): void
  addEventListener(event: string, callback: () => void): void
}

interface TwitchPlayerOptions {
  width: string
  height: string
  channel: string
  parent: string[]
  autoplay: boolean
  muted: boolean
  controls: boolean
}

type TwitchPlayerCtor = new (target: string, options: TwitchPlayerOptions) => TwitchPlayerInstance

declare global {
  interface Window {
    Twitch?: { Player?: TwitchPlayerCtor }
  }
}

let loading: Promise<TwitchPlayerCtor> | null = null

/** Loads the embed script once for the page. */
function loadEmbed(): Promise<TwitchPlayerCtor> {
  if (typeof window !== "undefined" && window.Twitch?.Player) return Promise.resolve(window.Twitch.Player)
  if (loading) return loading
  loading = new Promise<TwitchPlayerCtor>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = EMBED_SRC
    script.async = true
    script.onload = () => {
      const Player = window.Twitch?.Player
      if (Player) resolve(Player)
      else reject(new Error("twitch embed missing"))
    }
    script.onerror = () => reject(new Error("twitch embed failed"))
    document.head.appendChild(script)
  }).catch((e: unknown) => {
    loading = null
    throw e
  })
  return loading
}

/** The quality as the strip shows it: AUTO, or the level's own name (720p60). */
export function qualityLabel(name: string, list: Quality[]): string {
  if (!name || name === "auto") return "AUTO"
  return list.find((q) => q.name === name)?.group || name
}

export function useTwitchPlayer(channel: string, targetId: string) {
  const player = useRef<TwitchPlayerInstance | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(true)
  const [volume, setVolumeState] = useState(0.5)
  const [quality, setQuality] = useState("AUTO")

  useEffect(() => {
    if (!channel) {
      // Nothing to play (the provider closed the item): drop the last item's state.
      setReady(false)
      setFailed(false)
      setPaused(false)
      return
    }
    let cancelled = false
    setReady(false)
    setFailed(false)
    setPaused(false)
    loadEmbed()
      .then((Player) => {
        const target = document.getElementById(targetId)
        if (cancelled || !target) return
        target.replaceChildren()
        const p = new Player(targetId, {
          width: "100%",
          height: "100%",
          channel,
          parent: [window.location.hostname],
          autoplay: true,
          muted: true,
          controls: !EMBED_HIDES_CONTROLS,
        })
        player.current = p
        const sync = () => {
          setPaused(false)
          setMuted(p.getMuted())
          setVolumeState(p.getVolume())
          setQuality(qualityLabel(p.getQuality(), p.getQualities()))
        }
        p.addEventListener("ready", () => {
          if (cancelled) return
          setReady(true)
          sync()
        })
        p.addEventListener("playing", () => {
          if (!cancelled) sync()
        })
        p.addEventListener("play", () => {
          if (!cancelled) setPaused(false)
        })
        p.addEventListener("pause", () => {
          if (!cancelled) setPaused(true)
        })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      player.current = null
      document.getElementById(targetId)?.replaceChildren()
    }
  }, [channel, targetId])

  const togglePlay = useCallback(() => {
    const p = player.current
    if (!p) return
    if (paused) p.play()
    else p.pause()
    setPaused(!paused)
  }, [paused])

  const toggleMute = useCallback(() => {
    const p = player.current
    if (!p) return
    const next = !muted
    p.setMuted(next)
    setMuted(next)
  }, [muted])

  const setVolume = useCallback((value: number) => {
    const p = player.current
    if (!p) return
    p.setVolume(value)
    p.setMuted(value === 0)
    setVolumeState(value)
    setMuted(value === 0)
  }, [])

  const cycleQuality = useCallback(() => {
    const p = player.current
    if (!p) return
    const list = p.getQualities()
    if (list.length === 0) return
    const at = list.findIndex((q) => q.name === p.getQuality())
    const next = list[(at + 1) % list.length]
    p.setQuality(next.name)
    setQuality(qualityLabel(next.name, list))
  }, [])

  return { ready, failed, paused, muted, volume, quality, togglePlay, toggleMute, setVolume, cycleQuality }
}
