"use client"

import { useCallback, useSyncExternalStore } from "react"
import { ASSET, staticAsset } from "@/lib/assets"

export type MinaSound = "pick" | "hammer" | "item"

const FILES: Record<MinaSound, string> = {
  pick: "apps/mina/pick.ogg",
  hammer: "apps/mina/hammer.mp3",
  item: "apps/mina/item.mp3",
}

// Module-level mute flag: survives menu <-> dig and «Volver a jugar», resets on reload, never stored.
let muted = false
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}
const getMuted = () => muted

const clips: Partial<Record<MinaSound, HTMLAudioElement>> = {}

function clip(name: MinaSound): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null
  let a = clips[name]
  if (!a) {
    a = new Audio(staticAsset(ASSET.smartrotom.audio, FILES[name]))
    a.preload = "auto"
    clips[name] = a
  }
  return a
}

export function useMinaSound() {
  const isMuted = useSyncExternalStore(subscribe, getMuted, () => false)

  const toggleMuted = useCallback(() => {
    muted = !muted
    listeners.forEach((cb) => cb())
  }, [])

  /** Plays a clone, so strikes in quick succession overlap instead of cutting each other off. */
  const play = useCallback((name: MinaSound) => {
    if (muted) return
    const base = clip(name)
    if (!base) return
    const a = base.cloneNode() as HTMLAudioElement
    void a.play().catch(() => {})
  }, [])

  /** Warms the three files so the first strike has no gap. */
  const preload = useCallback(() => {
    ;(Object.keys(FILES) as MinaSound[]).forEach(clip)
  }, [])

  return { muted: isMuted, toggleMuted, play, preload }
}
