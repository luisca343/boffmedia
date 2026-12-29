"use client"

import * as React from "react"
import { createContext, useContext } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import type { TnMatch } from "./tournaments-util"

export const TournamentAddress = createContext<{ slug: string; phase?: number } | null>(null)

export function TnMatchLink({ match, round, children }: { match: TnMatch; round?: number; children?: React.ReactNode }) {
  const address = useContext(TournamentAddress)
  const t = useTranslations("torneos.pairings")
  if (!address || !match.id || !match.top || !match.bot) return children ?? null
  const params = new URLSearchParams()
  if (address.phase) params.set("phase", String(address.phase))
  if (round) params.set("round", String(round))
  return (
    <Link
      href={`/torneos/${address.slug}/partida/${match.id}?${params}`}
      prefetch={false}
      aria-label={t("openMatch", { a: match.top.name, b: match.bot.name })}
      className="inline-flex min-h-6 items-center max-sm:min-h-11 max-sm:min-w-10 max-sm:justify-center max-sm:px-1 gap-1 px-2 text-12 text-accent-bright underline focus-ring"
    >
      {children ?? t("match")}
    </Link>
  )
}
