"use client"

import type { Abilities, Pokemon } from "@/types/Pokemon"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { ChevronRightIcon, SparklesIcon } from "@boffmedia/ui"
import { PokedexStatus } from "../../../dexUtils"
import { usePokedexData } from "@/hooks/usePokedexData"

// Small labels, not headings-as-decoration: the section already has its title in the tabs.
function Label({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="m-0 mb-2 font-pk-mono text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-pk-surface-500">
      {children}
    </h3>
  )
}

// The right column of the info grid: Descripción · Datos · Habilidades.
export function BasicInfo({ pokemon, formIndex, formName }: { pokemon: Pokemon; formIndex: number; formName: string }) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const isVisible = getPokemonStatus(pokemon.dex, formName) !== PokedexStatus.UNSEEN
  const description = isVisible ? t(`pixelmon_${pokemon.name.toLowerCase()}_description`) : t("unknown_description")
  const abilities = (pokemon.forms[formIndex].abilities || pokemon.forms[0].abilities) as Abilities

  const height = pokemon.forms[formIndex].dimensions?.height || pokemon.forms[0]?.dimensions?.height
  const catchRate = pokemon.forms[formIndex].catchRate ?? pokemon.forms[0]?.catchRate
  const baseExp = pokemon.forms[formIndex].spawn?.baseExp ?? pokemon.forms[0]?.spawn?.baseExp

  const facts = [
    { label: t("info_height"), value: height ? `${height}` : "—", unit: "m" },
    { label: t("info_weight"), value: pokemon.forms[formIndex].weight || pokemon.forms[0]?.weight || "—", unit: "kg" },
    { label: t("info_catch_rate"), value: catchRate !== undefined ? `${catchRate}` : "—", unit: "/255" },
    { label: t("info_base_exp"), value: baseExp !== undefined ? `${baseExp}` : "—", unit: "" },
  ]

  const renderAbility = (ability: string, hidden: boolean) => {
    const key = ability.replace(/\s+/g, "")
    return (
      <li key={ability}>
        <Link
          href={`/smartrotom/pokedex/habilidades/${ability}`}
          className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pk-accent-ui,#fb923c)]"
        >
          <span className="flex items-center gap-2 text-[0.9375rem] font-semibold text-pk-surface-50 group-hover:underline group-hover:decoration-white/30 group-hover:underline-offset-4">
            {t(`ability_${key}`)}
            {hidden && (
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-px font-pk-mono text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-pk-secondary-300 shadow-[inset_0_0_0_1px_rgba(103,232,249,.45)]">
                <SparklesIcon className="h-2.5 w-2.5" />
                {t("info_hidden_ability")}
              </span>
            )}
          </span>
          <ChevronRightIcon className="row-span-2 h-4 w-4 self-center text-pk-surface-500 transition-transform group-hover:translate-x-0.5 group-hover:text-pk-surface-200" />
          <span className="text-[0.8125rem] leading-[1.5] text-pk-surface-300">{t(`ability_${key}_description`)}</span>
        </Link>
      </li>
    )
  }

  const idBase = `info-${pokemon.dex}`

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section aria-labelledby={`${idBase}-desc`}>
        <Label id={`${idBase}-desc`}>{t("info_description")}</Label>
        <p className="m-0 max-w-[62ch] text-[1.0625rem] leading-[1.6] text-pk-surface-100">{description}</p>
      </section>

      <section aria-labelledby={`${idBase}-data`}>
        <Label id={`${idBase}-data`}>{t("info_data")}</Label>
        <dl className="m-0 grid grid-cols-2 border-y border-white/[0.06] sm:grid-cols-4">
          {facts.map((fact, i) => (
            <div
              key={fact.label}
              className={`flex flex-col gap-1 py-3 sm:px-4 sm:first:pl-0 ${i % 2 === 1 ? "pl-4" : ""} ${
                i > 0 ? "sm:border-l sm:border-white/[0.06]" : ""
              } ${i % 2 === 1 ? "border-l border-white/[0.06]" : ""} ${i > 1 ? "border-t border-white/[0.06] sm:border-t-0" : ""}`}
            >
              <dt className="font-pk-mono text-[0.6875rem] uppercase tracking-[0.1em] text-pk-surface-500">{fact.label}</dt>
              <dd className="m-0 flex items-baseline gap-1 tabular-nums">
                <span className="text-[1.25rem] font-bold text-pk-surface-50">{fact.value}</span>
                {fact.unit && <span className="text-xs font-medium text-pk-surface-400">{fact.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby={`${idBase}-abilities`}>
        <Label id={`${idBase}-abilities`}>{t("info_abilities")}</Label>
        <ul className="m-0 list-none divide-y divide-white/[0.06] border-y border-white/[0.06] p-0">
          {abilities?.abilities?.map((ability: string) => renderAbility(ability, false))}
          {abilities?.hiddenAbilities?.map((ability: string) => renderAbility(ability, true))}
        </ul>
      </section>
    </div>
  )
}
