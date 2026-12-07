"use client"

import { useMemo } from "react"
import { useLocale, useTranslations } from "next-intl"
import type { Video } from "../types"
import { durationSeconds, formatCount, relativeTime } from "../_utils/youtube"

/** Locale-aware strings MewTube repeats on every card: views, "views · age", a long duration. */
export function useVideoFormat() {
  const t = useTranslations("mewtube.common")
  const locale = useLocale()
  return useMemo(() => {
    const views = (raw?: string | number): string => {
      if (raw === undefined || raw === null || raw === "") return ""
      const n = Number(raw)
      if (!Number.isFinite(n)) return ""
      return t("views", { count: n, display: formatCount(n, locale) })
    }
    return {
      locale,
      views,
      /** "1,2 M visitas · hace 2 días"; either half is dropped when YouTube did not send it. */
      meta: (v: Video): string =>
        [views(v.statistics?.viewCount), relativeTime(v.snippet.publishedAt, locale)].filter(Boolean).join(" · "),
      /** "1 h 42 min" / "42 min", for the featured video. */
      longDuration: (iso?: string): string => {
        const total = durationSeconds(iso)
        if (total === undefined || total <= 0) return ""
        const h = Math.floor(total / 3600)
        const m = Math.round((total % 3600) / 60)
        return h > 0 ? t("durationHm", { h, m }) : t("durationM", { m: Math.max(1, m) })
      },
      count: (key: "subscribers" | "videos" | "likes", raw?: string | number): string => {
        if (raw === undefined || raw === "") return ""
        const n = Number(raw)
        return Number.isFinite(n) ? t(key, { count: n, display: formatCount(n, locale) }) : ""
      },
    }
  }, [t, locale])
}
