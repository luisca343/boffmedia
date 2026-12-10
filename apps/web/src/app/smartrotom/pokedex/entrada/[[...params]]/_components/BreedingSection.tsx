"use client"

import Link from "next/link"
import { useMemo } from "react"
import { useTranslations } from "next-intl"
import type { Pokemon } from "@/types/Pokemon"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../../../dexUtils"
import { useCatalogue } from "../../../_hooks/useCatalogue"
import { speciesLabel } from "../../../_utils/entryNames"
import { EGG_GROUP_KEYS, eggGroupKey, eggPartners } from "../_utils/entryFacts"

const KNOWN_GROUPS: readonly string[] = EGG_GROUP_KEYS

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[12px] text-pk-tx-3">{label}</dt>
      <dd className="m-0 text-[0.9375rem] font-semibold text-pk-tx-1">{children}</dd>
    </div>
  )
}

/** 04 Crianza: egg groups, cycles, and the species it can breed with (from the catalogue already loaded for the list). */
export function BreedingSection({ pokemon, formIndex }: { pokemon: Pokemon; formIndex: number }) {
  const t = useTranslations("pokedex")
  const catalogue = useCatalogue()
  const { getPokemonStatus } = usePokedexData()
  const form = pokemon.forms[formIndex] ?? pokemon.forms[0]
  const eggGroups = form?.eggGroups ?? pokemon.forms[0]?.eggGroups
  const eggCycles = form?.eggCycles ?? pokemon.forms[0]?.eggCycles
  const result = useMemo(() => eggPartners(catalogue, eggGroups, pokemon.dex), [catalogue, eggGroups, pokemon.dex])
  const noGroups = result.groups.length === 0

  const groupName = (raw: string) => {
    const key = eggGroupKey(raw)
    return KNOWN_GROUPS.includes(key) ? t(`eggGroup.${key}`) : raw
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-x-8 gap-y-4 border-y border-pk-ln-1 py-3">
        <Fact label={t("breeding.groups")}>{noGroups ? t("noData") : (eggGroups ?? []).map(groupName).join(" · ")}</Fact>
        <Fact label={t("breeding.cycles")}>
          {typeof eggCycles === "number" ? <span className="tabular-nums">{eggCycles}</span> : t("noData")}
        </Fact>
      </dl>
      <Link href="#info" className="w-fit text-[0.8125rem] font-medium text-pk-primary-300 hover:underline hover:underline-offset-4">
        {t("breeding.ratio")}
      </Link>

      {result.noEggs ? (
        <div>
          <p className="m-0 text-[0.9375rem] font-semibold text-pk-tx-1">{t("breeding.none")}</p>
          <p className="m-0 mt-1 text-[0.8125rem] text-pk-tx-2">{t("breeding.undiscovered")}</p>
        </div>
      ) : noGroups ? null : (
        <div>
          <h3 className="m-0 mb-2 text-[0.8125rem] font-semibold text-pk-tx-2">{t("breeding.partners")}</h3>
          {result.partners.length === 0 ? (
            <p className="m-0 text-[0.8125rem] text-pk-tx-3">{t("noData")}</p>
          ) : (
            <ul aria-label={t("breeding.list")} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {result.partners.map((p) => {
                const seen = getPokemonStatus(p.dex, "base") !== PokedexStatus.UNSEEN
                return (
                  <li key={p.dex}>
                    <Link
                      href={`/smartrotom/pokedex/entrada/${p.dex}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-pk-ln-2 bg-pk-gr-1 px-2.5 text-[0.8125rem] text-pk-tx-1 hover:bg-pk-gr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pk-accent-ui,#fb923c)]"
                    >
                      <span className="font-pk-mono text-[12px] tabular-nums text-pk-tx-3">{String(p.dex).padStart(3, "0")}</span>
                      {seen ? speciesLabel(t, p.name) : "???"}
                    </Link>
                  </li>
                )
              })}
              {result.more > 0 && <li className="inline-flex h-8 items-center px-1 text-[0.8125rem] text-pk-tx-2">{t("breeding.more", { count: result.more })}</li>}
            </ul>
          )}
          {result.ditto && <p className="m-0 mt-3 text-[0.8125rem] text-pk-tx-2">{t("breeding.ditto")}</p>}
        </div>
      )}
    </div>
  )
}
