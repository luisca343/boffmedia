"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { knowledgeLevel, reveals, type Facet, type Knowledge } from "../../../_utils/knowledge"

/** What the player's Pokédex knows about one species form (D18); every gate on the entry reads it. */
export function useKnowledge(dex: number, form: string): Knowledge {
  const { getPokemonStatus } = usePokedexData()
  return knowledgeLevel(getPokemonStatus(dex, form))
}

/** A value that is not known yet: a dash, read as «Sin datos». The one explanation lives in Datos. */
export function Dash() {
  const t = useTranslations("pokedex")
  return (
    <span>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{t("noData")}</span>
    </span>
  )
}

/** A whole section that is not known yet: one muted line, not a block of dashes. */
export function LockedLine({ level }: { level: Knowledge }) {
  const t = useTranslations("pokedex")
  return <p className="m-0 border-y border-pk-ln-1 py-4 text-[0.8125rem] text-pk-tx-3">{level === "seen" ? t("knowledge.lockedSeen") : t("knowledge.lockedUnseen")}</p>
}

/**
 * Shows its children only when the player may know the fact; otherwise the fallback (a muted line
 * by default, `null` to leave nothing). Server components can be passed as children.
 */
export function Gate({ dex, form, facet, children, fallback }: { dex: number; form: string; facet: Facet; children: ReactNode; fallback?: ReactNode }) {
  const level = useKnowledge(dex, form)
  if (reveals(level, facet)) return <>{children}</>
  return <>{fallback === undefined ? <LockedLine level={level} /> : fallback}</>
}
