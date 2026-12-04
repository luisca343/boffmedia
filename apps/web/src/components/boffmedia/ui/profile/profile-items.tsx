"use client"

import * as React from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import type { PublicEventParticipation, UserActivityItemEntity, UserTrophiesEntity } from "@boffmedia/shared"
import { achievementIcon } from "@/components/boffmedia/ui/events/events-util"
import type { ActivityData, TrophyData } from "./profile-data"

// The shared half of /perfil and /u/[handle]: both render the same trophy case
// and activity feed from the same payloads, so the mapping lives once.

/** «hace 3 días» in the viewer's locale. */
export function useRelTime() {
  const locale = useLocale()
  return React.useCallback(
    (iso: string) => {
      const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
      const sec = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
      const units: [number, Intl.RelativeTimeFormatUnit][] = [
        [60, "second"],
        [3600, "minute"],
        [86400, "hour"],
        [2592000, "day"],
        [31536000, "month"],
      ]
      if (sec < 60) return rtf.format(-sec, "second")
      for (let i = 1; i < units.length; i++) {
        const [limit, unit] = units[i]
        if (sec < limit) return rtf.format(-Math.round(sec / units[i - 1][0]), unit)
      }
      return rtf.format(-Math.round(sec / 31536000), "year")
    },
    [locale],
  )
}

/** Earned first (newest first), then what is still locked; capped for the case. */
export function useTrophyItems(trophies: UserTrophiesEntity | null, limit = 12): TrophyData[] {
  const relTime = useRelTime()
  return React.useMemo(() => {
    const list = [...(trophies?.trophies ?? [])].sort((a, b) => {
      if (a.earned !== b.earned) return a.earned ? -1 : 1
      return (b.completedAt ?? "").localeCompare(a.completedAt ?? "")
    })
    return list.slice(0, limit).map((tr) => ({
      icon: achievementIcon(tr.category, tr.itemType),
      name: tr.name,
      meta: tr.earned && tr.completedAt ? relTime(tr.completedAt) : tr.description ?? undefined,
      rarity: tr.rarity ?? null,
      done: tr.earned,
      locked: !tr.earned,
      // The trophy payload carries no event id, so the catalogue is the
      // honest destination: it says which event awards each one.
      href: "/logros",
    }))
  }, [trophies, limit, relTime])
}

/**
 * The activity feed. An event join links to its event when the name matches
 * exactly ONE event in the profile's participation (the activity payload has
 * no id); an ambiguous or unknown name stays plain text rather than guessing.
 */
export function useActivityItems(
  activity: UserActivityItemEntity[],
  events?: PublicEventParticipation[] | null,
): ActivityData[] {
  const t = useTranslations("profile")
  const relTime = useRelTime()
  return React.useMemo(() => {
    const byName = new Map<string, number | null>()
    for (const e of events ?? []) byName.set(e.name, byName.has(e.name) ? null : e.id)
    const linkCls = "font-semibold text-txt no-underline transition-colors duration-[140ms] hover:text-accent-bright focus-ring"
    return activity.map((ac) => {
      const isAch = ac.type === "achievement"
      const eventId = !isAch ? byName.get(ac.name) ?? null : null
      const href = isAch ? "/logros" : eventId != null ? `/eventos/${eventId}` : null
      return {
        icon: isAch ? "trophy" : "calendar",
        text: (
          <>
            {isAch ? t("activity.unlocked") : t("activity.joined")}{" "}
            {href ? (
              <Link href={href} className={linkCls}>
                {ac.name}
              </Link>
            ) : (
              <b>{ac.name}</b>
            )}
          </>
        ),
        time: relTime(ac.at),
      }
    })
  }, [activity, events, relTime, t])
}
