"use client"

import type { Abilities, Pokemon } from "@/types/Pokemon"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { Check, ChevronRightIcon, Minus, X } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { knowledgeLevel, reveals } from "../../../_utils/knowledge"
import { Dash } from "./KnowledgeGate"
import { speciesLabel } from "../../../_utils/entryNames"
import { originParam } from "../../../_utils/originLink"
import { rideLines, type Tri } from "../_utils/entryFacts"

// The Minecraft player: the one reference the height bars compare against (A11, F-05).
const PLAYER_HEIGHT = 1.8

// Small headings in sentence case, not headings-as-decoration: the section already has its title in the tabs.
function Label({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="m-0 mb-2 text-[0.8125rem] font-semibold text-pk-tx-2">
      {children}
    </h3>
  )
}

/** One «En el servidor» line: icon and words, never colour alone. */
function RideRow({ label, value, hidden }: { label: string; value: Tri; hidden?: boolean }) {
  const t = useTranslations("pokedex")
  const Icon = hidden || value === "unknown" ? Minus : value === "yes" ? Check : X
  const word = hidden ? <Dash /> : value === "yes" ? t("ride.yes") : value === "no" ? t("ride.no") : t("noData")
  return (
    <div className="flex items-center gap-2 py-1.5">
      <Icon aria-hidden="true" className={`h-3.5 w-3.5 flex-none ${value === "yes" ? "text-pk-primary-300" : "text-pk-tx-3"}`} />
      <dt className="text-[0.8125rem] text-pk-tx-2">{label}</dt>
      <dd className="m-0 ml-auto text-[0.8125rem] font-semibold text-pk-tx-1">{word}</dd>
    </div>
  )
}

/** Height of the Pokémon next to the player's, as two bars on one scale; the labels say what each is. */
function HeightBars({ name, height }: { name: string; height: number }) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const nf = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 })
  const top = Math.max(height, PLAYER_HEIGHT)
  const bar = (h: number) => `${Math.max(4, (h / top) * 100)}%`
  return (
    <figure className="m-0 flex flex-col gap-1.5" aria-label={t("datos.heightCompare", { name, height: nf(height), you: nf(PLAYER_HEIGHT) })}>
      <div className="flex h-[88px] items-end gap-3" aria-hidden="true">
        <span className="block w-9 rounded-t bg-pk-primary-300" style={{ height: bar(height) }} />
        <span className="block w-9 rounded-t bg-pk-ln-3" style={{ height: bar(PLAYER_HEIGHT) }} />
      </div>
      <figcaption className="m-0 flex flex-col text-[12px] leading-4 text-pk-tx-2">
        <span>
          {name} · <span className="font-pk-mono tabular-nums">{nf(height)} m</span>
        </span>
        <span>{t("datos.you", { you: nf(PLAYER_HEIGHT) })}</span>
      </figcaption>
    </figure>
  )
}

// Datos: description, the measurements, how to get it, abilities.
export function BasicInfo({
  pokemon,
  formIndex,
  formName,
  biomeCount,
  evolvesFrom,
}: {
  pokemon: Pokemon
  formIndex: number
  formName: string
  /** Biomes it spawns in (GET biomes/:name); null when the read failed. */
  biomeCount: number | null
  /** The species it evolves from, from the evolution data; null when it evolves from none. */
  evolvesFrom: { name: string; dex: number; level?: number } | null
}) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const nf = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 })
  const { getPokemonStatus } = usePokedexData()
  const level = knowledgeLevel(getPokemonStatus(pokemon.dex, formName))
  const isVisible = reveals(level, "name")
  const showSize = reveals(level, "size")
  const showDetail = reveals(level, "abilities")
  const description = reveals(level, "description") ? t(`pixelmon_${pokemon.name.toLowerCase()}_description`) : null
  const abilities = (pokemon.forms[formIndex].abilities || pokemon.forms[0].abilities) as Abilities

  const height = pokemon.forms[formIndex].dimensions?.height || pokemon.forms[0]?.dimensions?.height
  const catchRate = pokemon.forms[formIndex].catchRate ?? pokemon.forms[0]?.catchRate
  const ride = rideLines(pokemon.forms[formIndex].movement ?? pokemon.forms[0]?.movement)

  const weight = pokemon.forms[formIndex].weight || pokemon.forms[0]?.weight
  const facts: { label: string; value: React.ReactNode; unit?: string }[] = [
    { label: t("info_height"), value: !showSize ? <Dash /> : height ? nf(Number(height)) : "—", unit: showSize && height ? "m" : undefined },
    { label: t("info_weight"), value: !showSize ? <Dash /> : weight ? nf(Number(weight)) : "—", unit: showSize && weight ? "kg" : undefined },
    { label: t("info_catch_rate"), value: !showDetail ? <Dash /> : catchRate !== undefined ? `${catchRate}` : "—", unit: showDetail && catchRate !== undefined ? "/255" : undefined },
  ]

  const renderAbility = (ability: string, hidden: boolean) => {
    const key = ability.replace(/\s+/g, "")
    return (
      <li key={ability}>
        <Link
          href={`/smartrotom/pokedex/habilidades/${encodeURIComponent(ability)}?desde=${originParam(pokemon.dex, formName || "base", "info")}`}
          className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pk-accent-ui,#fb923c)]"
        >
          <span className="flex items-center gap-2 text-[0.9375rem] font-semibold text-pk-primary-300 group-hover:underline group-hover:underline-offset-4">
            {t(`ability_${key}`)}
            {hidden && (
              <span className="inline-flex items-center rounded px-1.5 py-px text-[12px] font-medium text-pk-secondary-300 shadow-[inset_0_0_0_1px_rgba(103,232,249,.45)]">
                {t("info_hidden_ability")}
              </span>
            )}
          </span>
          <ChevronRightIcon className="row-span-2 h-4 w-4 self-center text-pk-surface-500 transition-transform group-hover:translate-x-0.5 group-hover:text-pk-surface-200" />
          <span className="text-[0.8125rem] leading-[1.5] text-pk-tx-2">{t(`ability_${key}_description`)}</span>
        </Link>
      </li>
    )
  }

  const idBase = `info-${pokemon.dex}`
  const evolvesSeen = evolvesFrom ? knowledgeLevel(getPokemonStatus(evolvesFrom.dex, "base")) !== "unseen" : false
  const evolvesName = evolvesFrom ? (evolvesSeen ? speciesLabel(t, evolvesFrom.name) : "???") : null
  // Unseen: the sentence above already says nothing is known, so the unknown fields render nothing, not dashes.
  const unseen = level === "unseen"
  const hasWhere = showSize && (biomeCount !== null || evolvesFrom !== null)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {level !== "caught" && <p className="m-0 max-w-[62ch] text-[0.8125rem] leading-[1.5] text-pk-tx-2">{level === "seen" ? t("knowledge.noteSeen") : t("knowledge.noteUnseen")}</p>}
      {!unseen && (
      <section aria-labelledby={`${idBase}-desc`}>
        <Label id={`${idBase}-desc`}>{t("info_description")}</Label>
        {description !== null ? <p className="m-0 max-w-[62ch] text-[1.0625rem] leading-[1.6] text-pk-tx-1">{description}</p> : <p className="m-0 text-[1.0625rem] text-pk-tx-3"><Dash /></p>}
      </section>
      )}

      {!unseen && (
      <section aria-labelledby={`${idBase}-data`}>
        <Label id={`${idBase}-data`}>{t("info_data")}</Label>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          {showSize && height ? <HeightBars name={isVisible ? speciesLabel(t, pokemon.name) : "???"} height={Number(height)} /> : null}
          <dl className="m-0 grid min-w-[15rem] flex-1 grid-cols-3 border-y border-pk-ln-1 pk-compact:grid-cols-2">
            {facts.map((fact, i) => (
              <div
                key={fact.label}
                className={`flex flex-col gap-1 px-4 py-3 first:pl-0 pk-compact:px-3 ${i > 0 ? "border-l border-pk-ln-1" : ""} ${
                  i % 2 === 0 ? "pk-compact:border-l-0 pk-compact:pl-0" : ""
                } ${i > 1 ? "pk-compact:border-t pk-compact:border-pk-ln-1" : ""}`}
              >
                <dt className="text-[12px] text-pk-tx-3">{fact.label}</dt>
                <dd className="m-0 flex items-baseline gap-1 tabular-nums">
                  <span className="text-[1.25rem] font-bold text-pk-tx-1">{fact.value}</span>
                  {fact.unit && <span className="text-xs font-medium text-pk-tx-2">{fact.unit}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-4 max-w-[22rem]">
          <h4 className="m-0 mb-1 text-[0.8125rem] font-semibold text-pk-tx-2">{t("ride.title")}</h4>
          <dl className="m-0 divide-y divide-pk-ln-1 border-y border-pk-ln-1">
            <RideRow label={t("ride.ride")} value={ride.ride} hidden={!reveals(level, "ride")} />
            <RideRow label={t("ride.fly")} value={ride.fly} hidden={!reveals(level, "ride")} />
            <RideRow label={t("ride.surf")} value={ride.surf} hidden={!reveals(level, "ride")} />
          </dl>
        </div>
      </section>
      )}

      {hasWhere && (
        <section aria-labelledby={`${idBase}-where`}>
          <Label id={`${idBase}-where`}>{t("datos.getIt")}</Label>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-px overflow-hidden rounded-[8px] border border-pk-ln-1 bg-pk-ln-1 p-0">
            {biomeCount !== null && (
              <li className="flex flex-col gap-1 bg-pk-gr-1 p-3">
                <span className="text-[12px] text-pk-tx-3">{t("datos.wild")}</span>
                <span className="text-[0.9375rem] font-semibold text-pk-tx-1">{biomeCount > 0 ? t("datos.biomes", { count: biomeCount }) : t("datos.noBiomes")}</span>
              </li>
            )}
            {evolvesFrom && evolvesName && (
              <li className="flex flex-col gap-1 bg-pk-gr-1 p-3">
                <span className="text-[12px] text-pk-tx-3">{t("datos.evolution")}</span>
                <span className="text-[0.9375rem] font-semibold text-pk-tx-1">{t("datos.evolvesFrom", { name: evolvesName })}</span>
                {evolvesFrom.level ? <span className="text-[0.8125rem] text-pk-tx-2">{t("datos.evolvesLevel", { level: evolvesFrom.level })}</span> : null}
              </li>
            )}
          </ul>
        </section>
      )}

      {!unseen && (
      <section aria-labelledby={`${idBase}-abilities`}>
        <Label id={`${idBase}-abilities`}>{t("info_abilities")}</Label>
        <ul className="m-0 list-none divide-y divide-pk-ln-1 border-y border-pk-ln-1 p-0">
          {showDetail ? (
            <>
              {abilities?.abilities?.map((ability: string) => renderAbility(ability, false))}
              {abilities?.hiddenAbilities?.map((ability: string) => renderAbility(ability, true))}
            </>
          ) : (
            <li className="py-3 text-[0.9375rem] text-pk-tx-3">
              <Dash />
            </li>
          )}
        </ul>
      </section>
      )}
    </div>
  )
}
