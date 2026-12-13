"use client"

import { useTranslations } from "next-intl"
import type { ExtendedPokemonW } from "@/types/dto/pc-pokemon.dto"
import { typesOf } from "../_utils/derive"
import { teamWeaknesses } from "../_utils/teamWeaknesses"
import { TypeBadge } from "./ui"

/** The types that hit several members of a team super-effectively, with the count. */
export function WeaknessChips({
  members,
  speciesByDex,
  className = "",
}: {
  members: ExtendedPokemonW[]
  speciesByDex: Parameters<typeof typesOf>[1]
  className?: string
}) {
  const t = useTranslations("pc")
  if (members.length === 0) return null
  const weak = teamWeaknesses(members.map((p) => typesOf(p, speciesByDex)))
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className="text-xs font-semibold text-pc-fg-subtle">{t("teams.weaknesses")}</span>
      {weak.length === 0 ? (
        <span className="text-xs text-pc-fg-subtle">{t("teams.noWeaknesses")}</span>
      ) : (
        weak.map((w) => (
          <span key={w.type} className="inline-flex items-center gap-1">
            <TypeBadge type={w.type} size="sm" />
            <span className="font-pc-mono text-[0.6875rem] text-pc-fg-muted">×{w.count}</span>
          </span>
        ))
      )}
    </div>
  )
}
