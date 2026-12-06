"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { ClockIcon, Moon, Sun } from "@boffmedia/ui"
import useGetWeather from "@/app/smartrotom/tiempo/_hooks/useGetWeather"
import { mcTimeToRealTime } from "@/lib/utils"
import { SrTooltip } from "@/components/smartrotom/chrome/SrTooltip"
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus"

type Mode = "game" | "real"
const STORAGE_KEY = "sr-nav-clock"

function realTime(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

// Same night window as getDayNightIcon in lib/minecraftWeather (13450..22550 ticks).
function isNight(ticks: number): boolean {
  return ticks >= 13450 && ticks < 22550
}

/** Nav clock: in-game time or real time, toggled on click and remembered per browser. */
export function NavClock() {
  const t = useTranslations("smartrotom.nav.clock")
  const { weatherData, minecraftTime } = useGetWeather()
  const [mode, setMode] = useState<Mode>("game")
  const [real, setReal] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved === "game" || saved === "real") setMode(saved)
    } catch {
      /* storage unavailable: keep default */
    }
  }, [])

  // Aligned to the minute boundary, then every 60s.
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined
    setReal(realTime())
    const delay = 60000 - (Date.now() % 60000)
    const timeout = setTimeout(() => {
      setReal(realTime())
      interval = setInterval(() => setReal(realTime()), 60000)
    }, delay)
    return () => {
      clearTimeout(timeout)
      if (interval) clearInterval(interval)
    }
  }, [])

  // The hook starts at weather "" and only fills in after a successful fetch.
  const gameReady = weatherData.weather !== ""
  const game = gameReady ? mcTimeToRealTime(minecraftTime) : "--:--"
  const mounted = real !== null
  const shown = !mounted ? "--:--" : mode === "game" ? game : real
  const other = mode === "game" ? t("real", { time: real ?? "--:--" }) : t("game", { time: game })
  const hint = `${other} · ${t("toggle")}`
  const current = mode === "game" ? t("game", { time: shown }) : t("real", { time: shown })

  const toggle = () => {
    const next: Mode = mode === "game" ? "real" : "game"
    setMode(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }

  const Marker = mode === "real" ? ClockIcon : gameReady && isNight(minecraftTime) ? Moon : Sun

  return (
    <SrTooltip content={hint}>
      <button
        type="button"
        onClick={toggle}
        aria-label={`${current}. ${t("toggle")}`}
        className={`group flex h-8 items-center gap-1.5 rounded-none px-2 transition-colors hover:bg-sr-panel-2 ${SR_FOCUS_RING}`}
      >
        <Marker size={16} strokeWidth={2} aria-hidden="true" className="text-sr-txt-muted" />
        <span className="font-display text-xl leading-none tabular-nums tracking-tight text-sr-txt">{shown}</span>
      </button>
    </SrTooltip>
  )
}
