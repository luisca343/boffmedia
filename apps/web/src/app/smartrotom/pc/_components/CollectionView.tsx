"use client"

import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react"
import { useTranslations } from "next-intl"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useMarks, useMons } from "../_hooks/queries"
import { usePcNames } from "../_hooks/usePcNames"
import { useNuevo } from "../_hooks/useNuevo"
import { usePcSection } from "../_hooks/usePcSection"
import { locId, MAX_COMPARE, usePcUi } from "../_stores/pcUiStore"
import type { Mon, SortField } from "../_types/pc.types"
import { boxName } from "../_utils/boxMeta"
import { ivPct, isShiny, typesOf } from "../_utils/derive"
import { filterMons, hasAnyFilter, sortMons } from "../_utils/filters"
import { markOf } from "../_utils/marks"
import { SMART_VIEWS } from "../_utils/smartViews"
import { TONE_TEXT, toneOf } from "../_utils/tones"
import { StateScreen } from "./StateScreen"
import { Button, ChipButton, Icon, Select, Skeleton, Sprite, toast, TypeBadge, type IconName } from "./ui"

type ViewMode = "table" | "grid"

const SORT_FIELDS: SortField[] = ["box", "level", "dex", "name", "iv"]

// Columns drop by priority: nature and ability at pcq-999, types at pcq-699.
const COLS =
  "grid-cols-[minmax(0,1.6fr)_3.5rem_8.5rem_minmax(0,1fr)_minmax(0,1.2fr)_4rem_minmax(7.5rem,1fr)] " +
  "pcq-999:grid-cols-[minmax(0,2fr)_3.5rem_8.5rem_4rem_minmax(7.5rem,1fr)] " +
  "pcq-699:grid-cols-[minmax(0,2fr)_3rem_3.5rem_minmax(0,1fr)]"

const ROW_BASE =
  "grid items-center gap-2 border-b border-pc-line px-3 py-1.5 text-[0.8125rem] [content-visibility:auto] [contain-intrinsic-size:auto_2.75rem]"

/** Every Pokémon, across all boxes and the party, as one filtered and sorted list. */
export function CollectionView() {
  const t = useTranslations("pc")
  const names = usePcNames()
  const { go } = usePcSection()
  const { mons, isLoading } = useMons()
  const { data: marks } = useMarks()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)

  const filters = usePcUi((s) => s.filters)
  const search = usePcUi((s) => s.search)
  const sort = usePcUi((s) => s.sort)
  const setSort = usePcUi((s) => s.setSort)
  const clearFilters = usePcUi((s) => s.clearFilters)
  const activeView = usePcUi((s) => s.activeView)
  const savedViews = usePcUi((s) => s.savedViews)
  const applyView = usePcUi((s) => s.applyView)
  const boxMeta = usePcUi((s) => s.boxMeta)
  const selected = usePcUi((s) => s.selected)
  const detail = usePcUi((s) => s.detail)
  const selectOnly = usePcUi((s) => s.selectOnly)
  const toggleSelected = usePcUi((s) => s.toggleSelected)
  const selectRange = usePcUi((s) => s.selectRange)
  const setCompare = usePcUi((s) => s.setCompare)

  const [mode, setMode] = useState<ViewMode>("table")
  const nuevo = useNuevo()
  const [onlyNuevo, setOnlyNuevo] = useState(false)

  const rows = useMemo(() => {
    const found = filterMons(mons, filters, search, { speciesByDex, marks: marks ?? {} })
    const shown = onlyNuevo && nuevo.enabled ? found.filter((m) => nuevo.keys.has(m.key)) : found
    return sortMons(shown, sort, names.pokemonName)
  }, [mons, filters, search, sort, speciesByDex, marks, names, onlyNuevo, nuevo])
  const orderedIds = useMemo(() => rows.map((m) => locId(m.loc)), [rows])

  const nuevoOn = onlyNuevo && nuevo.enabled
  const filtering = hasAnyFilter(filters, search) || nuevoOn
  const detailId = detail ? locId(detail) : null

  const isOn = (id: string) => selected.has(id) || (selected.size === 0 && id === detailId)

  const pick = (e: MouseEvent, m: Mon) => {
    const id = locId(m.loc)
    if (e.shiftKey) selectRange(id, orderedIds)
    else if (e.ctrlKey || e.metaKey) toggleSelected(id)
    else selectOnly(m.loc)
  }
  // Roving tabindex: one tab stop in the table, arrows move between rows.
  const gridRef = useRef<HTMLDivElement>(null)
  const [cursor, setCursor] = useState<string | null>(null)
  const cursorId = cursor && orderedIds.includes(cursor) ? cursor : (orderedIds[0] ?? null)
  const focusRow = (id: string) => {
    setCursor(id)
    gridRef.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(id)}"]`)?.focus()
  }
  const pickKey = (e: KeyboardEvent, m: Mon) => {
    const id = locId(m.loc)
    const at = orderedIds.indexOf(id)
    const jump =
      e.key === "ArrowDown" ? at + 1
      : e.key === "ArrowUp" ? at - 1
      : e.key === "Home" ? 0
      : e.key === "End" ? orderedIds.length - 1
      : null
    if (jump !== null) {
      e.preventDefault()
      const to = orderedIds[Math.max(0, Math.min(orderedIds.length - 1, jump))]
      if (!to) return
      if (e.shiftKey) selectRange(to, orderedIds)
      focusRow(to)
      return
    }
    if (e.key === " ") {
      e.preventDefault()
      toggleSelected(id)
    } else if (e.key === "Enter") {
      e.preventDefault()
      selectOnly(m.loc)
    }
  }

  const compare = () => {
    if (selected.size > MAX_COMPARE) {
      toast(t("compare.max", { max: MAX_COMPARE }), "info")
      return
    }
    setCompare([...selected])
    go("comparar")
  }

  const sortBy = (field: SortField) =>
    setSort({ field, dir: sort.field === field && sort.dir === "asc" ? "desc" : "asc" })

  const where = (m: Mon) =>
    m.loc.kind === "party" ? t("collection.party") : boxName(boxMeta, m.loc.box ?? 0)

  const head = (field: SortField | null, label: string, extra = "") => {
    const on = field !== null && sort.field === field
    return (
      <div
        role="columnheader"
        aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
        className={`text-xs font-bold text-pc-fg-subtle ${extra}`}
      >
        {field ? (
          <button
            type="button"
            onClick={() => sortBy(field)}
            className={`inline-flex items-center gap-1 hover:text-pc-fg ${on ? "text-pc-accent" : ""}`}
          >
            {label}
            {on && <span aria-hidden="true">{sort.dir === "asc" ? "↑" : "↓"}</span>}
          </button>
        ) : (
          label
        )}
      </div>
    )
  }

  const empty = !isLoading && mons.length === 0
  const none = !isLoading && mons.length > 0 && rows.length === 0

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-none flex-wrap items-center gap-2 px-3.5 pb-2 pt-3">
        <h1 className="font-pc-display text-lg font-bold text-pc-fg">{t("collection.title")}</h1>
        <span className="font-pc-mono text-xs text-pc-fg-subtle">
          {filtering
            ? t("collection.countOf", { count: rows.length, total: mons.length })
            : t("collection.count", { count: rows.length })}
        </span>
        {filtering && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              clearFilters()
              setOnlyNuevo(false)
            }}
          >
            {t("common.clear")}
          </Button>
        )}
        <span className="flex-1" />

        {nuevo.enabled && (nuevo.count > 0 || onlyNuevo) && (
          <Button
            variant="neutral"
            size="sm"
            active={onlyNuevo}
            aria-pressed={onlyNuevo}
            onClick={() => setOnlyNuevo((v) => !v)}
          >
            {t("nuevo.filter")}
            <span className="font-pc-mono">{nuevo.count}</span>
          </Button>
        )}

        {mode === "grid" && (
          <>
            <Select
              size="sm"
              value={sort.field}
              aria-label={t("filters.sortBy")}
              onChange={(e) => setSort({ ...sort, field: e.target.value as SortField })}
              className="!w-auto"
            >
              {SORT_FIELDS.map((f) => (
                <option key={f} value={f}>
                  {t(`filters.sortFields.${f}`)}
                </option>
              ))}
            </Select>
            <Button
              variant="neutral"
              size="sm"
              onClick={() => setSort({ ...sort, dir: sort.dir === "asc" ? "desc" : "asc" })}
            >
              <Icon name="sort" size={14} />
              {sort.dir === "asc" ? t("filters.asc") : t("filters.desc")}
            </Button>
          </>
        )}

        <div role="group" aria-label={t("collection.view")} className="flex gap-1">
          {(["table", "grid"] as const).map((v) => (
            <Button
              key={v}
              variant="neutral"
              size="sm"
              active={mode === v}
              aria-pressed={mode === v}
              onClick={() => setMode(v)}
            >
              <Icon name={v === "table" ? "list" : "grid"} size={14} />
              <span className="pcq-699:hidden">{t(`collection.${v}`)}</span>
            </Button>
          ))}
        </div>

        <Button variant="accent" size="sm" disabled={selected.size < 2} onClick={compare} className="pcq-699:hidden">
          <Icon name="layers" size={14} />
          {selected.size >= 2 ? t("collection.compareN", { count: selected.size }) : t("compare.open")}
        </Button>
      </div>

      {/* Phone: the views sit here with their names; the sidebar strip has no room for them. */}
      <div role="group" aria-label={t("views.title")} className="hidden flex-none gap-1.5 overflow-x-auto px-3.5 pb-2 pcq-699:flex">
        {[...SMART_VIEWS, ...savedViews].map((v) => {
          const on = activeView?.id === v.id
          return (
            <ChipButton key={v.id} active={on} aria-pressed={on} onClick={() => (on ? clearFilters() : applyView(v))} className="flex-none">
              <Icon name={v.icon as IconName} size={12} className={TONE_TEXT[toneOf(v.tone)]} />
              {v.nameKey ? t(v.nameKey) : v.name ?? ""}
            </ChipButton>
          )
        })}
      </div>

      {empty ? (
        <StateScreen icon="boxes" title={t("emptyStorage.title")} body={t("emptyStorage.body")} />
      ) : none ? (
        <StateScreen
          icon="search"
          title={t("collection.noneTitle")}
          body={t("collection.noneBody")}
          action={{ label: t("collection.clearFilters"), onClick: clearFilters }}
        />
      ) : mode === "table" ? (
        <div className="min-h-0 flex-1 overflow-auto px-3.5 pb-3.5">
          <div ref={gridRef} role="grid" aria-label={t("collection.aria")} aria-multiselectable="true" className="pc-glass rounded-pc-lg">
            <div role="row" className={`grid ${COLS} items-center gap-2 border-b border-pc-line-strong px-3 py-2`}>
              {head("name", t("filters.sortFields.name"))}
              {head("level", t("filters.sortFields.level"))}
              {head(null, t("collection.cols.types"), "pcq-699:hidden")}
              {head(null, t("detail.nature"), "pcq-999:hidden")}
              {head(null, t("detail.abilities"), "pcq-999:hidden")}
              {head("iv", t("collection.cols.iv"))}
              {head("box", t("filters.sortFields.box"))}
            </div>

            {isLoading
              ? Array.from({ length: 10 }, (_, i) => (
                  <div key={i} aria-busy="true" className="border-b border-pc-line px-3 py-2">
                    <Skeleton className="h-7 w-full" />
                  </div>
                ))
              : rows.map((m) => {
                  const p = m.pokemon
                  const id = locId(m.loc)
                  const on = isOn(id)
                  const fav = markOf(marks ?? {}, m.key).favorite
                  return (
                    // unslop-anything-ignore clickable-div
                    <div
                      key={id}
                      role="row"
                      data-row-id={id}
                      tabIndex={id === cursorId ? 0 : -1}
                      onFocus={() => setCursor(id)}
                      aria-selected={on}
                      onClick={(e) => pick(e, m)}
                      onKeyDown={(e) => pickKey(e, m)}
                      className={`${ROW_BASE} ${COLS} cursor-pointer outline-none transition-colors focus-visible:shadow-[inset_0_0_0_2px_rgb(var(--pc-accent))] ${
                        on ? "bg-pc-accent/[.13]" : "hover:bg-white/[.04]"
                      }`}
                    >
                      <div role="cell" className="flex min-w-0 items-center gap-2">
                        <Sprite dex={p.dex} form={p.form} palette={p.palette} className="h-9 w-9 flex-none" />
                        <span className="min-w-0 truncate font-semibold text-pc-fg">{names.pokemonName(p)}</span>
                        {isShiny(p) && (
                          <>
                            <Icon name="sparkles" size={13} className="flex-none text-pc-warn" />
                            <span className="sr-only">{t("slot.shiny")}</span>
                          </>
                        )}
                        {fav && <Icon name="heart" size={13} fill="currentColor" className="flex-none text-pc-bad" />}
                        {nuevo.keys.has(m.key) && (
                          <span className="flex-none rounded bg-pc-accent px-1 text-[0.6875rem] font-bold uppercase leading-[0.875rem] text-pc-bg">
                            {t("nuevo.mark")}
                          </span>
                        )}
                      </div>
                      <div role="cell" className="font-pc-mono text-pc-fg-muted">
                        {p.level}
                      </div>
                      <div role="cell" className="flex flex-wrap gap-1 pcq-699:hidden">
                        {typesOf(p, speciesByDex).map((ty) => (
                          <TypeBadge key={ty} type={ty} size="sm" />
                        ))}
                      </div>
                      <div role="cell" className="truncate text-pc-fg-muted pcq-999:hidden">
                        {names.nature(p.nature)}
                      </div>
                      <div role="cell" className="truncate text-pc-fg-muted pcq-999:hidden">
                        {p.ability ? names.ability(p.ability) : "—"}
                      </div>
                      <div role="cell" className="font-pc-mono font-bold text-pc-fg">
                        {ivPct(p)}%
                      </div>
                      <div role="cell" title={where(m)} className="truncate text-pc-fg-muted pcq-699:line-clamp-2 pcq-699:whitespace-normal pcq-699:break-words pcq-699:leading-tight">
                        {where(m)}
                        {m.loc.kind === "box" && (
                          <span className="ml-1 font-pc-mono text-[0.6875rem] text-pc-fg-subtle">
                            {m.loc.index + 1}
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
          </div>
        </div>
      ) : (
        <div
          role="group"
          aria-label={t("collection.aria")}
          className="grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] content-start gap-2 overflow-auto px-3.5 pb-3.5"
        >
          {isLoading
            ? Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-32" />)
            : rows.map((m) => {
                const p = m.pokemon
                const id = locId(m.loc)
                const on = isOn(id)
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={(e) => pick(e, m)}
                    className={`flex flex-col items-center gap-0.5 rounded-pc-sm border p-2 text-center [content-visibility:auto] [contain-intrinsic-size:auto_8rem] ${
                      on
                        ? "border-pc-accent bg-pc-accent/[.13]"
                        : "border-pc-line bg-pc-panel-2 hover:border-pc-line-strong"
                    }`}
                  >
                    <Sprite dex={p.dex} form={p.form} palette={p.palette} className="h-16 w-16" />
                    <b className="w-full truncate text-[0.78125rem] text-pc-fg">{names.pokemonName(p)}</b>
                    <span className="font-pc-mono text-[0.6875rem] text-pc-fg-muted">
                      {t("collection.levelIv", { level: p.level, iv: ivPct(p) })}
                    </span>
                    <span className="w-full truncate text-[0.6875rem] text-pc-fg-subtle">{where(m)}</span>
                  </button>
                )
              })}
        </div>
      )}
    </div>
  )
}
