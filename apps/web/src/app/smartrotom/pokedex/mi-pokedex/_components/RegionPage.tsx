"use client"

import Link from "next/link"
import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { collectibleForms, type DexBreakdown } from "../../_hooks/useDexBreakdown"
import { PokemonSprite } from "../../_components/PokemonSprite"
import { speciesLabel } from "../../_utils/entryNames"
import { generationLabel, regionName } from "../../_utils/generation"
import { moveInGrid, nextMissing, regionCells, type DexState, type RegionCell } from "../_utils/progreso"

/** The three status marks of Inicio's legend: filled circle (caught), ring (seen), dashed ring (not seen). */
function Mark({ state, className }: { state: DexState; className?: string }) {
  return (
    <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className={`${className ?? ""} ${state === "caught" ? "text-pk-mark-caught" : state === "seen" ? "text-pk-mark-seen" : "text-pk-mark-unseen"}`}>
      {state === "caught" ? (
        <circle cx="5" cy="5" r="5" fill="currentColor" />
      ) : (
        <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={state === "unseen" ? "2.4 1.8" : undefined} />
      )}
    </svg>
  )
}
const STATE_KEY: Record<DexState, string> = { caught: "dexStatus.caught", seen: "dexStatus.seen", unseen: "progreso.unseen" }

const Cell = memo(function Cell({
  cell,
  selected,
  tabIndex,
  label,
  onPick,
}: {
  cell: RegionCell
  selected: boolean
  tabIndex: 0 | -1
  label: string
  onPick: (dex: number) => void
}) {
  return (
    <li
      role="option"
      id={`reg-${cell.dex}`}
      data-dex={cell.dex}
      aria-selected={selected}
      aria-label={label}
      tabIndex={tabIndex}
      onClick={() => onPick(cell.dex)}
      onFocus={() => onPick(cell.dex)}
      className={`relative flex h-[4.75rem] cursor-pointer flex-col items-center justify-end gap-0.5 rounded-[5px] bg-pk-gr-1 pb-1 hover:bg-pk-gr-2 ${selected ? "bg-pk-gr-3 shadow-[inset_0_0_0_3px_rgb(var(--pk-p-400))]" : ""}`}
    >
      <Mark state={cell.state} className="absolute left-1.5 top-1.5" />
      {/* Caught and seen show their art (D18); a not-seen one keeps the number only, which also keeps the grid cheap. The 40 px slot is always there, so nothing shifts when art arrives. */}
      <span aria-hidden="true" className="grid h-10 w-10 place-items-center overflow-hidden">
        {cell.state !== "unseen" && <PokemonSprite id={cell.dex} form="base" palette="none" width={40} height={40} />}
      </span>
      <span aria-hidden="true" className="font-pk-mono text-[12px] tabular-nums text-pk-tx-2">
        {String(cell.dex).padStart(4, "0")}
      </span>
    </li>
  )
})

/**
 * One region as a numbered living dex: every species of the generation in dex order, each cell marked by
 * shape (filled circle = caught, ring = seen, dashed = not seen) and showing its art unless unseen. The selected Pokémon's line names it (an unseen
 * one stays ???) and offers its entry and the next one still missing.
 */
export function RegionPage({ gen, breakdown }: { gen: number; breakdown: DexBreakdown }) {
  const t = useTranslations("pokedex")
  const router = useRouter()
  const list = useRef<HTMLUListElement>(null)
  const stat = breakdown.gens.find((g) => g.gen === gen)
  const region = regionName(t, gen) ?? generationLabel(t, gen)

  const cells = useMemo(() => regionCells(breakdown.dexable, gen, breakdown.caughtDex, breakdown.seenDex), [breakdown, gen])
  const byDex = useMemo(() => new Map(breakdown.dexable.map((p) => [p.dex, p] as const)), [breakdown.dexable])
  const first = useMemo(() => nextMissing(cells, null)?.dex ?? cells[0]?.dex ?? null, [cells])
  const [picked, setPicked] = useState<number | null>(null)
  const selected = picked !== null && cells.some((c) => c.dex === picked) ? picked : first
  const pick = useCallback((dex: number) => setPicked(dex), [])

  // A new region starts on its own first missing species.
  useEffect(() => setPicked(null), [gen])

  const selectedCell = cells.find((c) => c.dex === selected) ?? null
  const selectedSpecies = selectedCell ? byDex.get(selectedCell.dex) : undefined
  const unseen = selectedCell?.state === "unseen"
  const no = selectedCell ? String(selectedCell.dex).padStart(4, "0") : ""
  const name = !selectedCell ? "" : unseen || !selectedSpecies ? "???" : speciesLabel(t, selectedSpecies.name)
  const next = selectedCell ? nextMissing(cells, selectedCell.dex) : null
  const pct = stat && stat.total > 0 ? Math.min(100, (stat.caught / stat.total) * 100) : 0

  const focusDex = (dex: number) => {
    setPicked(dex)
    list.current?.querySelector<HTMLElement>(`[data-dex="${dex}"]`)?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === "Enter" && selectedCell) {
      e.preventDefault()
      router.push(entryHref(selectedCell.dex, selectedSpecies))
      return
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key) || !list.current) return
    e.preventDefault()
    const items = Array.from(list.current.children) as HTMLElement[]
    const top = items[0]?.offsetTop
    const cols = Math.max(1, items.filter((el) => el.offsetTop === top).length)
    const at = Math.max(0, cells.findIndex((c) => c.dex === selected))
    const to = moveInGrid(at, e.key, cols, cells.length)
    if (cells[to]) focusDex(cells[to].dex)
  }

  return (
    <section aria-labelledby="prog-region" className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-col gap-2">
        <h2 id="prog-region" className="m-0 font-pc-display text-[22px] font-bold text-pk-tx-1">
          {t("progreso.regionTitle", { region })}
        </h2>
        <div className="flex items-center gap-4">
          <p className="m-0 font-pk-mono text-[14px] tabular-nums text-pk-tx-1">{t("progreso.regionCount", { caught: stat?.caught ?? 0, total: stat?.total ?? cells.length })}</p>
          <span aria-hidden="true" className="block h-1.5 max-w-64 flex-1 overflow-hidden rounded-[2px] bg-pk-gr-3">
            <i className="block h-full bg-pk-tx-2" style={{ width: `${pct}%` }} />
          </span>
        </div>
      </header>

      {selectedCell && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[6px] bg-pk-gr-2 px-3 py-2">
          <p aria-live="polite" className="m-0 min-w-0 flex-1 text-[14px] text-pk-tx-1">
            <span className="font-pk-mono tabular-nums text-pk-tx-2">{t("hero.dexNumber", { dex: no })}</span> <b className="font-semibold">{name}</b>
            <span className="text-pk-tx-2"> · {t(STATE_KEY[selectedCell.state])}</span>
          </p>
          <Link href={entryHref(selectedCell.dex, selectedSpecies)} className="pk-link inline-flex h-8 items-center rounded-[7px] border border-pk-ln-3 px-3 text-[13px] font-semibold">
            {t("progreso.viewEntry")}
          </Link>
          {next ? (
            <button type="button" onClick={() => focusDex(next.dex)} className="pk-link inline-flex h-8 items-center rounded-[7px] border border-pk-ln-3 px-3 text-[13px] font-semibold">
              {t("progreso.nextMissing")}
            </button>
          ) : (
            <span className="text-[13px] text-pk-tx-2">{t("progreso.regionDone")}</span>
          )}
        </div>
      )}

      <ul
        ref={list}
        role="listbox"
        aria-label={t("progreso.gridLabel", { region })}
        aria-activedescendant={selected !== null ? `reg-${selected}` : undefined}
        onKeyDown={onKeyDown}
        className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-1 p-0"
      >
        {cells.map((cell) => (
          <Cell
            key={cell.dex}
            cell={cell}
            selected={cell.dex === selected}
            tabIndex={cell.dex === selected ? 0 : -1}
            label={t("progreso.cellAria", { no: String(cell.dex).padStart(4, "0"), state: t(STATE_KEY[cell.state]) })}
            onPick={pick}
          />
        ))}
      </ul>

      <ul aria-label={t("progreso.legendLabel")} className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-[13px] text-pk-tx-2">
        {(["caught", "seen", "unseen"] as DexState[]).map((state) => (
          <li key={state} className="inline-flex items-center gap-2">
            <Mark state={state} />
            {t(STATE_KEY[state])}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The entry opens on the species' first collectible form. */
function entryHref(dex: number, species: Parameters<typeof collectibleForms>[0] | undefined): string {
  const form = species ? collectibleForms(species)[0] : "base"
  return `/smartrotom/pokedex/entrada/${dex}/${form}`
}
