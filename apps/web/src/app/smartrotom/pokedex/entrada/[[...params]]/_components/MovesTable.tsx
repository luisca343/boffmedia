"use client"
import { LevelUpMove, Moves, Pokemon } from "@/types/Pokemon"
import Link from "next/link"
import { TypeChip, TypeFilter } from "../../../_components/ui"
import { ALL_TYPES } from "../../../_utils/typeColors"
import { useTranslations } from "next-intl"
import { getMoveTranslationKey, getTranslatedMoveName } from "@/utils/pokemonTranslations"
import { useMemo, useState } from "react"
import { SearchIcon, ChevronRightIcon } from "@boffmedia/ui"

interface MoveEntry {
  key: string
  name: string
  type: string
  category: string
  power: number
  accuracy: number
  pp: number
  level?: number
  source: string
  effect: string
}

// Columns collapse instead of scrolling: below `sm` accuracy and PP drop out and the category
// shows as its glyph. The level column exists only on the level-up tab.
// From `xl` the spare width carries the move's effect (one line, full text on hover) instead
// of an empty gap between the name and the numbers.
const GRID_LEVEL =
  "grid-cols-[2rem_minmax(0,1fr)_auto_auto_2.5rem_1rem] sm:grid-cols-[2.5rem_minmax(0,1fr)_6.5rem_6.5rem_3rem_3rem_4.5rem_1rem] xl:grid-cols-[2.5rem_minmax(9rem,14rem)_6.5rem_6.5rem_3rem_3rem_4.5rem_minmax(0,1fr)_1rem]"
const GRID_PLAIN =
  "grid-cols-[minmax(0,1fr)_auto_auto_2.5rem_1rem] sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_3rem_3rem_4.5rem_1rem] xl:grid-cols-[minmax(9rem,14rem)_6.5rem_6.5rem_3rem_3rem_4.5rem_minmax(0,1fr)_1rem]"
const headCls = "font-pk-mono text-[0.625rem] uppercase tracking-[0.08em] text-pk-surface-500"
const fieldCls =
  "rounded-[6px] border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[0.8125rem] text-pk-surface-100 outline-none focus-visible:border-[var(--pk-accent-ui,#fb923c)]"

export function UnifiedMovesTable({ pokemon, formIndex, moveData }: { pokemon: Pokemon; formIndex: number; moveData: any }) {
  const t = useTranslations("pokedex")
  const [tab, setTab] = useState<"all" | "level" | "mt" | "egg" | "tutor">("all")
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<string | null>(null)

  const moves = (pokemon.forms[formIndex].moves || pokemon.forms[0].moves) as Moves | undefined

  const moveEntries = useMemo(() => {
    const entries: MoveEntry[] = []
    if (!moves) return entries
    const push = (moveName: string, source: string, level?: number) => {
      const data = moveData?.[moveName]
      if (!data) return
      entries.push({
        key: moveName,
        name: getTranslatedMoveName(moveName, t),
        type: data.type?.toLowerCase() || "normal",
        category: data.category?.toLowerCase() || "status",
        power: data.power || 0,
        accuracy: data.accuracy || 0,
        pp: data.pp || 0,
        level,
        source,
        effect: t.has(`${getMoveTranslationKey(moveName)}_description`) ? t(`${getMoveTranslationKey(moveName)}_description`) : "",
      })
    }

    moves.levelUpMoves?.forEach((lm: LevelUpMove) => lm.attacks.forEach((m: string) => push(m, "level", lm.level)))

    const tmKeys = ["tmMoves", "tmMoves8", "tmMoves7", "tmMoves6", "tmMoves5", "tmMoves4", "tmMoves3", "tmMoves2", "tmMoves1", "trMoves", "hmMoves"]
    tmKeys.forEach((key) => {
      const list = (moves as any)[key]
      if (Array.isArray(list)) {
        list.forEach((m: string) => {
          if (moveData?.[m] && !entries.find((e) => e.key === m && e.source === "mt")) push(m, "mt")
        })
      }
    })

    moves.eggMoves?.forEach((m: string) => push(m, "egg"))
    moves.tutorMoves?.forEach((m: string) => push(m, "tutor"))
    return entries
  }, [moves, moveData, t])

  const counts = useMemo(
    () => ({
      all: new Set(moveEntries.map((m) => m.key)).size,
      level: moveEntries.filter((m) => m.source === "level").length,
      mt: moveEntries.filter((m) => m.source === "mt").length,
      egg: moveEntries.filter((m) => m.source === "egg").length,
      tutor: moveEntries.filter((m) => m.source === "tutor").length,
    }),
    [moveEntries]
  )

  // Canonical type order (Normal, Fire, Water…), only the types this Pokémon's moves use.
  const availableTypes = useMemo(() => {
    const present = new Set(moveEntries.map((m) => m.type))
    return ALL_TYPES.filter((type) => present.has(type))
  }, [moveEntries])

  const filteredMoves = useMemo(() => {
    // "All" lists each move once, however many ways the Pokémon learns it.
    let list =
      tab === "all"
        ? moveEntries.filter((m, i, arr) => arr.findIndex((o) => o.key === m.key) === i)
        : moveEntries.filter((m) => m.source === tab)
    if (query.trim()) list = list.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()))
    if (typeFilter) list = list.filter((m) => m.type === typeFilter)
    if (tab === "level") list.sort((a, b) => (a.level || 0) - (b.level || 0))
    else list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [moveEntries, tab, query, typeFilter])

  if (!moves) return <div className="text-pk-surface-300 text-center py-4">{t("moves_not_available")}</div>

  const TABS = [
    { id: "all" as const, label: t("moves_all"), count: counts.all },
    { id: "level" as const, label: t("moves_by_level"), count: counts.level },
    { id: "mt" as const, label: t("moves_tm_hm"), count: counts.mt },
    { id: "egg" as const, label: t("moves_egg"), count: counts.egg },
    { id: "tutor" as const, label: t("moves_tutor"), count: counts.tutor },
  ]

  const showLevel = tab === "level"
  const grid = showLevel ? GRID_LEVEL : GRID_PLAIN

  return (
    <div>
      <div className="mb-3 flex gap-1 overflow-x-auto border-b border-white/[0.06]">
        {TABS.map((tb) => {
          const isActive = tab === tb.id
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              aria-pressed={isActive}
              className={`relative inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-[0.8125rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pk-accent-ui,#fb923c)] ${
                isActive ? "text-pk-surface-50" : "text-pk-surface-400 hover:text-pk-surface-100"
              }`}
            >
              {tb.label}
              <span className="font-pk-mono text-[0.625rem] tabular-nums text-pk-surface-500">{tb.count}</span>
              {isActive && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-[var(--pk-accent-ui,#fb923c)]" />}
            </button>
          )
        })}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[12rem] flex-1 sm:max-w-[18rem]">
          <span className="sr-only">{t("moves_filter_placeholder")}</span>
          <SearchIcon className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pk-surface-500" />
          <input
            type="search"
            placeholder={t("moves_filter_placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${fieldCls} w-full pl-8`}
          />
        </label>
        <TypeFilter
          value={typeFilter}
          onChange={setTypeFilter}
          label={t("moves_type")}
          anyLabel={t("moves_any_type")}
          types={availableTypes}
        />
      </div>

      <div role="table" aria-label={t("entrada_moves")}>
        <div role="row" className={`grid ${grid} items-end gap-x-2.5 border-b border-white/[0.06] px-2 py-2 sm:gap-x-3`}>
          {showLevel && <span role="columnheader" className={headCls}>{t("moves_level")}</span>}
          <span role="columnheader" className={headCls}>{t("moves_move")}</span>
          <span role="columnheader" className={headCls}>{t("moves_type")}</span>
          <span role="columnheader" className={headCls}>{t("moves_category")}</span>
          <span role="columnheader" className={`${headCls} text-right`}>{t("moves_pow")}</span>
          <span role="columnheader" className={`${headCls} hidden text-right sm:block`}>{t("moves_acc")}</span>
          <span role="columnheader" className={`${headCls} hidden text-right sm:block`}>PP</span>
          <span role="columnheader" className={`${headCls} hidden pl-3 xl:block`}>{t("moves_effect")}</span>
          <span aria-hidden="true" />
        </div>

        {filteredMoves.length > 0 ? (
          filteredMoves.map((move, index) => (
            <Link
              key={`${move.key}-${index}`}
              role="row"
              href={`/smartrotom/pokedex/movimientos/${move.key}`}
              className={`group grid ${grid} items-center gap-x-2.5 border-b border-white/[0.04] px-2 py-2 text-[0.8125rem] transition-colors last:border-0 hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--pk-accent-ui,#fb923c)] sm:gap-x-3`}
            >
              {showLevel && (
                <span role="cell" className="font-pk-mono text-xs tabular-nums text-pk-surface-400">
                  {move.level ?? "—"}
                </span>
              )}
              <span role="cell" className="truncate font-medium text-pk-surface-50">{move.name}</span>
              <span role="cell">
                <TypeChip type={move.type} size="sm" />
              </span>
              <span role="cell">
                <span className="sm:hidden">
                  <TypeChip type={move.category} size="sm" showLabel={false} />
                </span>
                <span className="hidden sm:inline-flex">
                  <TypeChip type={move.category} size="sm" />
                </span>
              </span>
              <span role="cell" className={`text-right font-pk-mono text-xs tabular-nums ${move.power ? "font-semibold text-pk-surface-100" : "text-pk-surface-500"}`}>
                {move.power || "—"}
              </span>
              <span role="cell" className="hidden text-right font-pk-mono text-xs tabular-nums text-pk-surface-300 sm:block">{move.accuracy || "—"}</span>
              <span role="cell" className="hidden whitespace-nowrap text-right font-pk-mono text-xs tabular-nums text-pk-surface-300 sm:block">{move.pp}</span>
              <span role="cell" className="hidden truncate pl-3 text-[0.78125rem] text-pk-surface-400 xl:block" title={move.effect}>
                {move.effect}
              </span>
              <ChevronRightIcon aria-hidden="true" className="h-3.5 w-3.5 text-pk-surface-500 transition-transform group-hover:translate-x-0.5 group-hover:text-pk-surface-200" />
            </Link>
          ))
        ) : (
          <div className="py-8 text-center text-[0.8125rem] text-pk-surface-400">{t("moves_no_results")}</div>
        )}
      </div>
    </div>
  )
}
