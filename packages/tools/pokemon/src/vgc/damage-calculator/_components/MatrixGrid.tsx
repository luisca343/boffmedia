"use client"

import * as React from "react"
import { Icon } from "@boffmedia/ui"
import { DkTable, type DkColumn } from "@boffmedia/ui/datakit"
import { useVgcT } from "../../i18n"
import { cn } from "@boffmedia/ui/cn"
import { PokemonSprite } from "./ui/PokemonSprite"
import { TypeBadge } from "./ui/TypeBadge"
import { damageColor, type DamageTone } from "./ui/theme"
import type { CalcPokemon, CalcField } from "../_types/calculator"
import { calcAllMoves, getKOVerdict } from "../_lib/smogonAdapter"
import { useLegalPokemon } from "../_hooks/useLegalPokemon"
import { useCalculatorStore } from "../_store/calculatorStore"

interface Props {
  attackers: CalcPokemon[]
  defenders: CalcPokemon[]
  field: CalcField
  useChampions: boolean
  cornerLabel: string
  emptyLabel: string
}

type Tip = { r: number; c: number; text: string; left: number; top: number } | null

// damage matrix (attackers × defenders, per move).
export function MatrixGrid({ attackers, defenders, field, useChampions, cornerLabel, emptyLabel }: Props) {
  const { regulation } = useCalculatorStore()
  const legal = useLegalPokemon(regulation)
  const t = useVgcT("calc")
  const tipId = React.useId()
  const tableRef = React.useRef<HTMLDivElement>(null)
  // Roving focus: one cell is in the tab order, the arrow keys move between cells.
  const [active, setActive] = React.useState({ r: 0, c: 0 })
  const [tip, setTip] = React.useState<Tip>(null)

  const typesOf = (name: string) => legal.find((p) => p.name === name)?.types ?? []

  const matrix = React.useMemo(
    () => attackers.map((a) => defenders.map((d) => calcAllMoves(a, d, field, useChampions))),
    [attackers, defenders, field, useChampions],
  )

  if (!attackers.length || !defenders.length) {
    return (
      <div className="grid place-items-center gap-[0.625rem] border border-dashed border-line-2 px-5 py-[4.375rem] text-center font-body text-13/[1.5] text-txt-dim">
        <Icon name="grid" size={26} />
        <p>{emptyLabel}</p>
      </div>
    )
  }

  // Every move line of every attacker is one grid row (r); every defender one column (c).
  const rowCount = attackers.reduce((n, a) => n + a.moves.length, 0)
  const colCount = defenders.length
  const cellSel = (r: number, c: number) => `[data-gr="${r}"][data-gc="${c}"]`
  const focusCell = (r: number, c: number) => {
    const rr = Math.max(0, Math.min(rowCount - 1, r))
    const cc = Math.max(0, Math.min(colCount - 1, c))
    const el = tableRef.current?.querySelector<HTMLElement>(cellSel(rr, cc))
    if (!el) return
    setActive({ r: rr, c: cc })
    el.focus()
  }
  const onCellKey = (e: React.KeyboardEvent, r: number, c: number) => {
    const move: Record<string, [number, number]> = {
      ArrowUp: [r - 1, c],
      ArrowDown: [r + 1, c],
      ArrowLeft: [r, c - 1],
      ArrowRight: [r, c + 1],
      Home: [r, 0],
      End: [r, colCount - 1],
    }
    if (e.key === "Escape") {
      // Closes the detail; focus stays on the cell.
      setTip(null)
      return
    }
    const to = move[e.key]
    if (!to) return
    e.preventDefault()
    focusCell(to[0], to[1])
  }
  const openTip = (el: HTMLElement, r: number, c: number, text: string) => {
    const box = el.getBoundingClientRect()
    const w = typeof window !== "undefined" ? window.innerWidth : 1200
    setTip({ r, c, text, left: Math.max(8, Math.min(box.left, w - 330)), top: box.bottom + 6 })
  }

  // The tab stop is the active cell when it has a result, else the first cell that does.
  let firstStop: string | null = null
  let activeValid = false
  {
    let r0 = 0
    attackers.forEach((a, i) => {
      a.moves.forEach((_, mi) => {
        defenders.forEach((_d, j) => {
          if (!matrix[i][j][mi]) return
          if (firstStop === null) firstStop = `${r0}:${j}`
          if (active.r === r0 && active.c === j) activeValid = true
        })
        r0++
      })
    })
  }
  const stopKey = activeValid ? `${active.r}:${active.c}` : firstStop

  const columns: DkColumn[] = [
    { key: "corner", label: cornerLabel, className: "sticky left-0 z-local-3 min-w-[9.375rem]" },
    ...defenders.map((d, j) => ({
      key: `d${j}`,
      align: "center" as const,
      className: "min-w-[7.375rem] normal-case",
      label: (
        <>
          <PokemonSprite name={d.name} size={34} />
          <span className="my-1 block font-display text-12 font-bold uppercase leading-[1.2] tracking-text text-txt">{d.name}</span>
          <span className="inline-flex justify-center gap-[3px]">
            {typesOf(d.name).map((tp) => (
              <TypeBadge key={tp} type={tp} small />
            ))}
          </span>
        </>
      ),
    })),
  ]

  let line = -1
  return (
    <div ref={tableRef} onMouseLeave={() => setTip(null)}>
      <DkTable
        compact
        columns={columns}
        aria-label={t("a11y.matrix")}
        className="max-h-[calc(var(--tool-vh,100dvh)*0.72)]"
        minWidth="100%"
      >
        <tbody>
          {attackers.map((a, i) => {
            const firstLine = line + 1
            line += a.moves.length
            return (
              <tr key={i}>
                <th scope="row" className="sticky left-0 z-local-1 min-w-[9.375rem] max-w-[11.875rem] bg-panel align-top">
                  <div className="mb-1.5 flex items-center gap-[0.4375rem] font-display text-12 font-bold uppercase leading-[1.15] tracking-text text-txt">
                    <PokemonSprite name={a.name} size={26} />
                    <span>{a.name}</span>
                  </div>
                  {a.moves.map((m, mi) => (
                    <div key={mi} className="truncate border-t border-dashed border-[color-mix(in_srgb,var(--line)_65%,transparent)] py-1 font-mono text-10 font-normal leading-[1.3] text-txt-muted">
                      {m.name || "—"}
                    </div>
                  ))}
                </th>
                {defenders.map((d, j) => (
                  <td key={j} className="align-top">
                    {/* Negative margins cancel the compact td padding, so each tint fills the whole cell. */}
                    <div className="-mx-1.5 -my-1">
                      <div className="h-[1.875rem] mt-1" aria-hidden="true" />
                      {matrix[i][j].map((res, mi) => {
                        const r = firstLine + mi
                        const verdict = res ? getKOVerdict(res) : null
                        const tone: DamageTone = !verdict || verdict.labelKey === "noKO"
                          ? "dim"
                          : verdict.labelKey.includes("OHKO")
                            ? "red"
                            : verdict.labelKey.startsWith("possible")
                              ? "amber"
                              : "orange"
                        const ko = verdict?.hits
                          ? `${verdict.hits === 1 ? "OHKO" : `${verdict.hits}HKO`}${verdict.labelKey.startsWith("possible") ? "?" : ""}`
                          : ""
                        const c = damageColor(tone)
                        const style = { color: c, background: tone !== "dim" ? `color-mix(in srgb, ${c} 12%, transparent)` : "transparent" }
                        const box = "flex w-full items-center gap-1.5 whitespace-nowrap px-[0.375rem] py-1 font-mono text-11 font-semibold leading-[1.3]"
                        if (!res) {
                          return (
                            <div key={mi} className={cn(box, "text-txt-dim")}>
                              —
                            </div>
                          )
                        }
                        const isActive = stopKey === `${r}:${j}`
                        return (
                          <button
                            key={mi}
                            type="button"
                            data-gr={r}
                            data-gc={j}
                            tabIndex={isActive ? 0 : -1}
                            aria-label={res.desc}
                            aria-describedby={tip && tip.r === r && tip.c === j ? tipId : undefined}
                            className={cn(box, "cursor-default border-0 text-left focus-inset")}
                            style={style}
                            onKeyDown={(e) => onCellKey(e, r, j)}
                            onFocus={(e) => {
                              setActive({ r, c: j })
                              openTip(e.currentTarget, r, j, res.desc)
                            }}
                            onBlur={() => setTip(null)}
                            onMouseEnter={(e) => openTip(e.currentTarget, r, j, res.desc)}
                          >
                            <b>
                              {res.minPct.toFixed(0)}–{res.maxPct.toFixed(0)}%
                            </b>
                            {ko && <span className="text-10 tracking-caps opacity-85">{ko}</span>}
                          </button>
                        )
                      })}
                    </div>
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </DkTable>
      {tip && (
        <div
          id={tipId}
          role="tooltip"
          data-theme="dark"
          className="pointer-events-none fixed z-tooltip max-w-[20rem] border border-solid border-line-2 bg-base-deep px-[0.6875rem] py-[0.5625rem] font-mono text-11 leading-normal text-txt shadow-raise"
          style={{ left: tip.left, top: tip.top }}
        >
          {tip.text}
        </div>
      )}
    </div>
  )
}
