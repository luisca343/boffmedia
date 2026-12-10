"use client"
import { useMemo, type CSSProperties } from "react"
import { useLocale, useTranslations } from "next-intl"
import type { Pokemon } from "@/types/Pokemon"
import { PokemonSprite } from "../../_components/PokemonSprite"
import { TypeChip, TypeGlyph } from "../../_components/ui"
import { formTypes } from "../../_hooks/useCatalogue"
import { speciesLabel } from "../../_utils/entryNames"
import { TYPE_COLORS, TYPE_LABEL_KEYS } from "../../_utils/typeColors"
import { abilityNotes, ABILITY_SOURCE, type AbilityNote } from "../_utils/abilityMatchups"
import { answerFor, attacksFor, formatMultiplier, tone, type MultiplierGroup } from "../_utils/effectiveness"

/**
 * The player's questions about a typing, answered top to bottom and never switched: what beats it, what
 * it resists, what cannot touch it, what its own moves hit, and (from a Pokémon) which abilities change
 * the picture. Every one of the 18 types is in exactly one of weak, resists, immune and the closed ×1
 * disclosure, so nothing is hidden.
 */
export default function TypeAnalysis({ types, pokemon }: { types: string[]; pokemon: Pokemon | null }) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const answer = useMemo(() => answerFor(types), [types])
  const notes = useMemo(() => (pokemon ? abilityNotes((pokemon.forms?.[0]?.abilities ?? undefined) as Parameters<typeof abilityNotes>[0], formTypes(pokemon)) : []), [pokemon])
  const label = (tp: string) => t(TYPE_LABEL_KEYS[tp])
  const typing = types.map(label).join(" / ")

  return (
    <section aria-labelledby="tipos-answer" className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 items-center gap-3">
        {pokemon && <PokemonSprite id={pokemon.dex} form="base" palette="none" width={56} height={56} />}
        <h2 id="tipos-answer" className="m-0 font-pk-display text-[1.375rem] font-bold tracking-tight text-pk-surface-50">
          {pokemon ? `${speciesLabel(t, pokemon.name)} · ${typing}` : typing}
        </h2>
      </div>

      <Block title={t("tipos.beatTitle")} id="tipos-beat">
        {answer.weak.length > 0 ? (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {answer.weak.flatMap((g) => g.types.map((tp) => <TypeTile key={tp} type={tp} m={g.m} locale={locale} big />))}
          </ul>
        ) : (
          <p className="m-0 text-[0.9375rem] text-pk-tx-2">{t("tipos.noWeakness")}</p>
        )}
      </Block>

      <div className="grid grid-cols-2 items-start gap-5 pk-phone:grid-cols-1">
        <Block title={t("tipos.resistTitle")} id="tipos-resist">
          {answer.resists.length > 0 ? <TileList groups={answer.resists} locale={locale} /> : <p className="m-0 text-[0.875rem] text-pk-tx-3">{t("tipos.none")}</p>}
        </Block>
        <Block title={t("tipos.immuneTitle")} id="tipos-immune">
          {answer.immune.length > 0 ? <TileList groups={[{ m: 0, types: answer.immune }]} locale={locale} /> : <p className="m-0 text-[0.875rem] text-pk-tx-3">{t("tipos.none")}</p>}
        </Block>
      </div>

      <Block title={t("tipos.attacksTitle")} id="tipos-attacks">
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {types.map((tp) => {
            const a = attacksFor(tp)
            return (
              <li key={tp} className="flex flex-col gap-1.5">
                <span className="text-[0.9375rem] font-semibold text-pk-tx-1">{t("tipos.attacksWith", { type: label(tp) })}</span>
                <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
                  <Line term={t("tipos.hitsHard")} list={a.strong} />
                  <Line term={t("tipos.hitsLittle")} list={a.weak} />
                  <Line term={t("tipos.hitsNone")} list={a.none} />
                </dl>
              </li>
            )
          })}
        </ul>
      </Block>

      <details className="group rounded-lg bg-white/[0.03] px-3 py-2">
        <summary className="cursor-pointer select-none text-[0.875rem] font-semibold text-pk-tx-2 hover:text-pk-tx-1">{t("tipos.neutralSummary", { count: answer.neutral.length })}</summary>
        <ul className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0 pb-1">
          {answer.neutral.map((tp) => (
            <li key={tp}>
              <TypeChip type={tp} size="md" />
            </li>
          ))}
        </ul>
      </details>

      {notes.length > 0 && (
        <Block title={t("tipos.abilitiesTitle")} id="tipos-abilities">
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {notes.map((n) => (
              <li key={n.ability} className="text-[0.9375rem] text-pk-tx-1">
                {noteSentence(n, t, locale)}
                {n.hidden && <span className="text-pk-tx-3"> {t("tipos.abilityHidden")}</span>}
              </li>
            ))}
          </ul>
          <p className="m-0 mt-1 text-[0.8125rem] text-pk-tx-3">{t("tipos.abilitySource", { source: ABILITY_SOURCE })}</p>
        </Block>
      )}
    </section>
  )
}

function noteSentence(n: AbilityNote, t: ReturnType<typeof useTranslations>, locale: string): string {
  const key = `ability_${n.ability.replace(/\s+/g, "")}`
  const ability = t.has(key) ? t(key) : n.ability
  const list = (types: string[]) => new Intl.ListFormat(locale, { type: "conjunction" }).format(types.map((tp) => t(TYPE_LABEL_KEYS[tp])))
  const m = n.matchup
  if (m.kind === "immune") return t("tipos.ability.immune", { ability, types: list(m.types) })
  if (m.kind === "half") return t("tipos.ability.half", { ability, types: list(m.types) })
  return t("tipos.ability.dry", { ability, immune: list([m.immune]), weak: list([m.weak]) })
}

function Block({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <h3 id={id} className="m-0 text-[0.9375rem] font-semibold text-pk-tx-1">
        {title}
      </h3>
      {children}
    </div>
  )
}

function TileList({ groups, locale }: { groups: MultiplierGroup[]; locale: string }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
      {groups.flatMap((g) => g.types.map((tp) => <TypeTile key={tp} type={tp} m={g.m} locale={locale} />))}
    </ul>
  )
}

function Line({ term, list }: { term: string; list: string[] }) {
  return (
    <>
      <dt className="text-[0.8125rem] text-pk-tx-2">{term}</dt>
      <dd className="m-0 flex flex-wrap items-center gap-1">
        {list.length > 0 ? (
          list.map((tp) => <TypeChip key={tp} type={tp} size="sm" />)
        ) : (
          <span className="text-pk-tx-3">
            <span aria-hidden="true">—</span>
            <span className="sr-only">{term}: </span>
          </span>
        )}
      </dd>
    </>
  )
}

/** A type as a tile: its glyph on the type colour, its name and the multiplier as a badge. */
function TypeTile({ type, m, locale, big = false }: { type: string; m: number; locale: string; big?: boolean }) {
  const t = useTranslations("pokedex")
  const tn = tone(m)
  return (
    <li
      style={{ "--tc": TYPE_COLORS[type] } as CSSProperties}
      className={`flex items-center gap-2.5 rounded-xl bg-white/[0.04] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--tc)_55%,transparent)] ${big ? "h-14 pl-2 pr-3" : "h-10 pl-1.5 pr-2.5"}`}
    >
      <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full text-white ${big ? "h-7 w-7" : "h-6 w-6"}`} style={{ background: TYPE_COLORS[type] }}>
        <TypeGlyph type={type} size={big ? 17 : 14} />
      </span>
      <span className={`font-semibold text-pk-tx-1 ${big ? "text-[1rem]" : "text-[0.875rem]"}`}>{t(TYPE_LABEL_KEYS[type])}</span>
      <span className="rounded-md px-1.5 py-0.5 text-[0.8125rem] font-bold tabular-nums" style={{ background: tn.bg, color: tn.fg }}>
        {formatMultiplier(m, locale)}
      </span>
    </li>
  )
}
