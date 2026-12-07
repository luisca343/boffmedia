"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { readDevice } from "@/components/smartrotom/behavior/media/deviceHistory"
import { useHistory } from "@/components/smartrotom/behavior/media/libraryQueries"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { watchedPercent, watchedKind, type WatchedKind } from "../_utils/progress"

export interface Watched {
  /** Whole percent when the history knows the position (players only), else null. */
  percent: number | null
  kind: WatchedKind
}

/**
 * What the viewer has already watched, by video id (plan D-49). Players read
 * the newest page of their account history, which carries positions; everyone
 * else reads this device's history, which only says "watched". Cards and the
 * queue use `get` to draw the ResumeBar and "visto al n %". Unknown means the
 * video is simply drawn as it was.
 */
export function useWatched(): {
  get: (videoId: string) => Watched | undefined
  /** The percent to draw as a ResumeBar: only for a video stopped between 5 % and 95 %. */
  progressOf: (videoId: string) => number | undefined
  /** "visto al 78 %" or "visto entero", for a card's meta line; empty when there is nothing to say. */
  label: (videoId: string) => string
} {
  const t = useTranslations("mewtube.library")
  const { kind } = useMediaIdentity()
  const isPlayer = kind === "player"
  const history = useHistory("youtube")
  const [device, setDevice] = useState<string[]>([])

  useEffect(() => {
    if (!isPlayer) setDevice(readDevice("youtube").map((e) => e.itemId))
  }, [isPlayer])

  const pages = history.data?.pages
  return useMemo(() => {
    const map = new Map<string, Watched>()
    if (isPlayer) {
      for (const page of pages ?? []) {
        for (const e of page.items) {
          if ((e.itemKind as string) !== "video" || map.has(e.itemId)) continue
          const percent = watchedPercent(e)
          map.set(e.itemId, { percent, kind: watchedKind(percent) })
        }
      }
    } else {
      for (const id of device) map.set(id, { percent: null, kind: "none" })
    }
    const get = (id: string) => map.get(id)
    return {
      get,
      progressOf: (id: string) => {
        const w = map.get(id)
        return w?.kind === "partial" && w.percent !== null ? w.percent : undefined
      },
      label: (id: string) => {
        const w = map.get(id)
        if (w?.kind === "partial") return t("seenAt", { percent: w.percent ?? 0 })
        return w?.kind === "full" ? t("seenFull") : ""
      },
    }
  }, [isPlayer, pages, device, t])
}
