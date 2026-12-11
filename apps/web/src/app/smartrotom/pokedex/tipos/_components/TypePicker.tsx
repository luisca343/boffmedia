"use client"
import { useCallback, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import type { Pokemon } from "@/types/Pokemon"
import { TypeChip, TypeChips, TypeGlyph } from "../../_components/ui"
import { DexCombobox } from "../../_components/DexCombobox"
import { useCatalogue, formTypes } from "../../_hooks/useCatalogue"
import { ALL_TYPES, TYPE_COLORS, TYPE_LABEL_KEYS } from "../../_utils/typeColors"
import { pickType } from "../_utils/effectiveness"

export const FOCUS = "dex-focus"

/**
 * The typing the page analyses: two slots (Tipo 1, Tipo 2) with a clear button each, the 18 types as
 * toggle buttons (see `pickType` for the rules) and «Elegir por Pokémon», which sets the slots to a
 * Pokémon's types. `onPick` always gets the whole next typing and the Pokémon it came from, if any
 * (null when the types were picked by hand).
 *
 * The grid is one tab stop; the arrows move through it in two dimensions (the column count is read
 * from the layout, 3 beside the answer and 9 on top of it) and Space or Enter toggle. Under
 * `pk-compact` a picked typing folds the grid into one line, «Fuego / Volador · Cambiar».
 */
export function TypePicker({
  selected,
  onPick,
}: {
  selected: string[]
  onPick: (types: string[], pokemon: Pokemon | null) => void
}) {
  const t = useTranslations("pokedex")
  const catalogue = useCatalogue()
  const [open, setOpen] = useState(false)
  const [rove, setRove] = useState(0)
  const grid = useRef<HTMLDivElement>(null)
  const label = (tp: string) => t(TYPE_LABEL_KEYS[tp])
  const folded = selected.length > 0 && !open

  const change = (next: string[]) => {
    onPick(next, null)
    if (next.length === 2) setOpen(false)
  }

  const search = useCallback(
    (query: string) => {
      const term = query.toLowerCase()
      return catalogue
        .filter((p) => !((p.forms?.[0]?.tags ?? []) as string[]).includes("undexable"))
        .filter((p) => p.name.toLowerCase().includes(term) || String(p.dex).includes(term))
        .slice(0, 7)
    },
    [catalogue],
  )

  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...(grid.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])]
    const at = buttons.findIndex((b) => b === document.activeElement)
    if (at < 0 || e.ctrlKey || e.metaKey || e.altKey) return
    const cols = Math.max(1, getComputedStyle(grid.current!).gridTemplateColumns.split(" ").length)
    const last = buttons.length - 1
    const next =
      e.key === "ArrowRight" ? Math.min(at + 1, last) : e.key === "ArrowLeft" ? Math.max(at - 1, 0) : e.key === "ArrowDown" ? Math.min(at + cols, last) : e.key === "ArrowUp" ? Math.max(at - cols, 0) : e.key === "Home" ? 0 : e.key === "End" ? last : -1
    if (next < 0) return
    e.preventDefault()
    buttons[next]?.focus()
  }

  const firstOn = ALL_TYPES.findIndex((tp) => selected.includes(tp))
  const tabStop = rove >= 0 && rove < ALL_TYPES.length ? rove : Math.max(firstOn, 0)

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {folded && (
        <div className="hidden items-center gap-3 pk-compact:flex">
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[0.9375rem] font-semibold text-pk-tx-1">
            {selected.map((tp, i) => (
              <span key={tp} className="inline-flex items-center gap-1.5">
                {i > 0 && <span aria-hidden="true">/</span>}
                {label(tp)}
              </span>
            ))}
          </span>
          <span aria-hidden="true" className="text-pk-tx-3">·</span>
          <button type="button" onClick={() => setOpen(true)} className={`rounded px-1 text-[0.875rem] font-semibold text-pk-primary-300 underline underline-offset-4 ${FOCUS}`}>
            {t("tipos.change")}
          </button>
        </div>
      )}

      <div className={`flex min-w-0 flex-col gap-3 ${folded ? "pk-compact:hidden" : ""}`}>
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
          {[0, 1].map((slot) => {
            const tp = selected[slot]
            return (
              <li key={slot} className={`flex h-11 min-w-0 items-center gap-2 rounded-full border py-1 pl-3 pr-1.5 ${tp ? "border-pk-ln-2 bg-white/[0.06]" : "border-dashed border-pk-ln-3 bg-transparent"}`}>
                <span className="flex min-w-0 flex-1 items-center">
                  <span className="sr-only">{t("tipos.slot", { n: slot + 1 })}: </span>
                  {tp ? <TypeChip type={tp} size="md" /> : <span className="truncate text-[0.875rem] text-pk-tx-2">{t("tipos.slotEmpty")}</span>}
                </span>
                {tp && (
                  <button
                    type="button"
                    onClick={() => change(selected.filter((s) => s !== tp))}
                    aria-label={t("tipos.clearSlot", { type: label(tp) })}
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-md text-pk-tx-2 hover:bg-white/[0.08] hover:text-pk-tx-1 ${FOCUS}`}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        <div role="group" aria-label={t("tipos.pickAria")} ref={grid} onKeyDown={move} className="grid grid-cols-3 gap-1.5 pk-compact:grid-cols-9">
          {ALL_TYPES.map((tp, i) => {
            const on = selected.includes(tp)
            return (
              <button
                key={tp}
                type="button"
                aria-pressed={on}
                tabIndex={i === tabStop ? 0 : -1}
                onFocus={() => setRove(i)}
                onClick={() => change(pickType(selected, tp))}
                style={{ "--tc": TYPE_COLORS[tp] } as CSSProperties}
                className={`group relative flex h-10 min-w-0 items-center gap-1.5 rounded-lg px-2.5 text-left text-[0.8125rem] font-semibold transition-colors pk-compact:h-[3.25rem] pk-compact:flex-col pk-compact:justify-center pk-compact:gap-0.5 pk-compact:px-0.5 ${FOCUS} ${
                  on ? "bg-[color-mix(in_oklab,var(--tc)_30%,#0a0d13)] text-white shadow-[inset_0_0_0_1.5px_var(--tc)]" : "bg-white/[0.03] text-pk-surface-200 hover:bg-white/[0.06] hover:text-pk-surface-50"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-white"
                  style={{ background: on ? "var(--tc)" : "color-mix(in oklab, var(--tc) 70%, #0a0d13)" }}
                >
                  <TypeGlyph type={tp} size={13} />
                </span>
                <span className="max-w-full truncate pk-compact:text-[0.75rem]">{label(tp)}</span>
              </button>
            )
          })}
        </div>

        <div className="relative flex min-w-0 flex-col gap-1">
          <span className="text-[0.75rem] text-pk-tx-3">{t("tipos.byPokemon")}</span>
          <DexCombobox<Pokemon>
            label={t("tipos.byPokemon")}
            placeholder={t("tipos.byPokemonPlaceholder")}
            size="md"
            search={search}
            getKey={(p) => String(p.dex)}
            onSelect={(p) => {
              onPick(formTypes(p), p)
              setOpen(false)
            }}
            clearOnSelect
            status={catalogue.length === 0 ? "loading" : "ready"}
            loadingText={t("search.loading")}
            emptyText={t("search.empty")}
            errorText={t("search.error")}
            retryLabel={t("search.retry")}
            listClassName="absolute left-0 right-0 top-full z-30 mt-1 rounded-xl border border-pk-ln-2 bg-pk-gr-2 p-1.5"
            listMaxHeight="15rem"
            renderOption={(p) => (
              <>
                <span className="w-10 font-pk-mono text-xs text-pk-tx-3">#{String(p.dex).padStart(3, "0")}</span>
                <span className="flex-1 truncate text-sm text-pk-tx-1">{p.name}</span>
                <TypeChips types={formTypes(p)} size="sm" showLabel={false} className="flex" />
              </>
            )}
          />
        </div>
      </div>
    </div>
  )
}
