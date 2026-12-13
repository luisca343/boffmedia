"use client"

// PAPER. The team list (left leaf) and the ficha of the picked Pokémon (right leaf, and the
// phone's Pokémon sheet). Chapter states (no connection, no team) are drawn by `Leaf`; this
// file only ever sees a team that was read.

import { useTranslations } from "next-intl"
import type { PokemonW } from "@boffmedia/shared"
import { prettyItem, typesOf } from "@/app/smartrotom/pc/_utils/derive"
import { TYPE_LABELS } from "@/app/smartrotom/pokedex/_utils/typeColors"
import { usePokemonStore } from "@/stores/pokemonStore"
import { cn } from "@/lib/utils"
import { chapter, chapterVars } from "../../_utils/chapters"
import { moveName } from "../../_utils/medals"
import type { ChapterProps, FichaMonProps } from "../Leaf"
import { Bar, Sprite, TypePill } from "../ui"
import { LeafHead } from "./Indice"

const STAT_KEYS = ["hp", "atk", "def", "spa", "spd", "spe"] as const

/** Pixelmon sends an empty hand as an item id, not as an empty string. */
const NO_ITEM = "item.minecraft.air"

/**
 * `PokemonW.stats` is declared `number[]` on the API entity but ships as `string[]` in
 * `@boffmedia/shared`. Every arithmetic read goes through `Number()`, otherwise `Math.max` sizes
 * the bars off lexical order.
 */
function nums(values: readonly (number | string)[] | undefined): number[] {
  return (values ?? []).map((v) => {
    const n = Number(v)
    return Number.isFinite(n) ? n : 0
  })
}

/** Types of a team member, from the species store, printed in Spanish. */
function useTypeLabels() {
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)
  return (mon: PokemonW) => typesOf(mon, speciesByDex).map((type) => TYPE_LABELS[type] ?? type)
}

function itemOf(mon: PokemonW): string | null {
  return mon.item && mon.item !== NO_ITEM ? prettyItem(mon.item) : null
}

function Pills({ types }: { types: string[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {types.map((type, i) => (
        <TypePill key={`${i}-${type}`} type={type} />
      ))}
    </span>
  )
}

export function Equipo({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const typesFor = useTypeLabels()
  const team = book.data.team.data ?? []
  const compact = book.layout.mode === "compact"

  return (
    <>
      <LeafHead>{t("equipo.heading")}</LeafHead>
      <ul className="min-h-0 flex-1">
        {team.map((mon, i) => {
          if (!mon) return null
          const selected = !book.phone && i === book.selection.mon
          const item = itemOf(mon)
          return (
            <li key={`${mon.dex}-${i}`} className="ps-rule-b">
              <button
                type="button"
                aria-current={selected ? "true" : "false"}
                onClick={() => book.select.mon(i)}
                className={cn(
                  "flex w-full items-center gap-3 px-1.5 py-[9px] text-left text-ps-ink hover:bg-white/50 group-data-[mode=compact]/book:gap-2 group-data-[mode=compact]/book:py-[3px]",
                  selected && "bg-white/80 shadow-[inset_3px_0_0_rgb(var(--ps-chapter))] hover:bg-white/80",
                )}
              >
                <Sprite dex={mon.dex} form={mon.form} palette={mon.palette} name="" size={compact ? 36 : 46} />
                <span className="grid min-w-0 flex-1 gap-1 group-data-[mode=compact]/book:gap-0.5">
                  <span className="font-ps-ceremony text-[1.0625rem] leading-none group-data-[mode=compact]/book:text-[0.90625rem]">
                    {mon.name || mon.species}
                    <small className="ps-num ml-1 font-ps-mono text-[0.6875rem] font-medium text-ps-ink-faint">
                      {t("common.level", { level: mon.level })}
                    </small>
                  </span>
                  <Pills types={typesFor(mon)} />
                </span>
                <span className="grid flex-none text-right text-xs font-semibold group-data-[mode=phone]/book:hidden">
                  <span>{mon.ability}</span>
                  <small className="text-[0.71875rem] font-normal text-ps-ink-soft group-data-[mode=compact]/book:hidden group-data-[mode=narrow]/book:hidden">
                    {item ?? t("equipo.ficha.noItem")}
                  </small>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-auto pt-2 text-[0.71875rem] text-ps-ink-soft group-data-[mode=compact]/book:hidden">
        {t("equipo.note")}
      </p>
    </>
  )
}

const SEC =
  "mb-2 mt-3.5 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[0.9375rem] group-data-[mode=compact]/book:mb-[5px] group-data-[mode=compact]/book:mt-[7px] group-data-[mode=compact]/book:pb-0.5 group-data-[mode=compact]/book:text-[0.8125rem]"

export function FichaMon({ index, book }: FichaMonProps) {
  const t = useTranslations("pasaporte")
  const typesFor = useTypeLabels()
  const team = book.data.team.data ?? []
  const mon = team[index] ?? team.find(Boolean)
  if (!mon) return null

  const stats = nums(mon.stats)
  const peak = Math.max(1, ...stats)
  // The party endpoint sends move OBJECTS even though the type says strings; `moveName` reads both.
  const moves = (mon.moves ?? []).map(moveName).filter((m): m is string => !!m)

  return (
    <div style={chapterVars(chapter("equipo").accent)}>
      <div className="flex items-center gap-4 border-b-2 border-ps-chapter pb-3.5 group-data-[mode=compact]/book:gap-2.5 group-data-[mode=compact]/book:pb-[7px]">
        <Sprite dex={mon.dex} form={mon.form} palette={mon.palette} name="" size={book.layout.mode === "compact" ? 62 : 112} />
        <div className="min-w-0">
          <h2 className="font-ps-ceremony text-[1.6875rem] font-normal leading-[1.1] group-data-[mode=compact]/book:text-xl">
            {mon.name || mon.species}
          </h2>
          <p className="ps-num mb-[7px] mt-1 font-ps-mono text-xs font-medium text-ps-ink-faint group-data-[mode=compact]/book:mb-[3px]">
            {t("common.level", { level: mon.level })}
          </p>
          <Pills types={typesFor(mon)} />
        </div>
      </div>

      <dl className="mt-3.5 grid grid-cols-2 gap-2.5 group-data-[mode=compact]/book:mt-[7px] group-data-[mode=compact]/book:gap-1.5">
        <div>
          <dt className="font-ps-mono text-[0.71875rem] font-medium text-ps-ink-faint">{t("equipo.ficha.ability")}</dt>
          <dd className="font-ps-ceremony text-base group-data-[mode=compact]/book:text-sm">{mon.ability || "—"}</dd>
        </div>
        <div>
          <dt className="font-ps-mono text-[0.71875rem] font-medium text-ps-ink-faint">{t("equipo.ficha.item")}</dt>
          <dd className="font-ps-ceremony text-base group-data-[mode=compact]/book:text-sm">
            {itemOf(mon) ?? t("equipo.ficha.noItem")}
          </dd>
        </div>
      </dl>

      <h3 className={SEC}>{t("equipo.ficha.moves")}</h3>
      <ul className="grid grid-cols-2 gap-x-[22px]">
        {moves.map((move, i) => (
          <li
            key={`${i}-${move}`}
            className="border-b border-dotted border-ps-ink/22 py-[5px] text-[0.78125rem] font-semibold group-data-[mode=compact]/book:py-[3px] group-data-[mode=compact]/book:text-xs"
          >
            {move}
          </li>
        ))}
      </ul>

      <h3 className={SEC}>{t("equipo.ficha.stats")}</h3>
      <ul className="grid gap-[7px] group-data-[mode=compact]/book:grid-cols-2 group-data-[mode=compact]/book:gap-x-3.5 group-data-[mode=compact]/book:gap-y-[3px]">
        {stats.slice(0, STAT_KEYS.length).map((value, i) => {
          const label = t(`equipo.stats.${STAT_KEYS[i]}`)
          return (
            <li
              key={STAT_KEYS[i]}
              className="grid grid-cols-[44px_40px_1fr] items-center gap-2 text-xs text-ps-ink-soft group-data-[mode=compact]/book:grid-cols-[34px_32px_1fr]"
            >
              <span>{label}</span>
              <b className="ps-num text-right font-ps font-semibold text-ps-ink">{value}</b>
              <Bar value={value} max={peak} label={`${label} ${value}`} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
