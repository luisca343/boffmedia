"use client"
import { ScrollStrip } from "../../_components/ScrollStrip"
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { useLocale, useTranslations } from "next-intl"
import { typeChart } from "../../dexUtils"
import { TypeChip, TypeGlyph } from "../../_components/ui"
import { TYPE_LABEL_KEYS, ALL_TYPES, TYPE_COLORS } from "../../_utils/typeColors"
import { formatMultiplier, tone } from "../_utils/effectiveness"
import { FOCUS } from "./TypePicker"

const LEGEND = [
  { m: 2, key: "chart_super_effective" },
  { m: 0.5, key: "chart_not_effective" },
  { m: 0, key: "chart_no_effect" },
  { m: 1, key: "eff_normal" },
]
const VERDICT: Record<string, string> = { "2": "chart_super_effective", "0.5": "chart_not_effective", "0": "chart_no_effect", "1": "chart_normal_damage" }
const MARK = "#f1f5f9"

type Point = { atk: string | null; def: string | null }

/**
 * Every single-type matchup, attacker by row, defender by column, in the page's multiplier colours.
 * The table is one tab stop: the arrows move over the headers and the cells, and a row and column
 * crosshair follows the pointer and the focus, with the matchup read out in words above. The picked
 * types' row and column carry a 2 px outline and a bold header, so the marker is not tint alone. A header
 * opens that type in the analysis. The header row and the attacker column stay pinned while the table
 * scrolls, so on a phone each number still traces back to its types.
 */
export default function FullTypeChart({ selected, onPick }: { selected: string[]; onPick: (type: string) => void }) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const [hover, setHover] = useState<Point | null>(null)
  const [focus, setFocus] = useState<Point | null>(null)
  const firstRow = selected[0] ? ALL_TYPES.indexOf(selected[0]) + 1 : 1
  const firstCol = selected[selected.length - 1] ? ALL_TYPES.indexOf(selected[selected.length - 1]) + 1 : 1
  const [rove, setRove] = useState<{ r: number; c: number }>({ r: firstRow, c: firstCol })
  const table = useRef<HTMLTableElement>(null)
  const label = (tp: string) => t(TYPE_LABEL_KEYS[tp])

  const point = hover ?? focus
  const lit = (atk: string | null, def: string | null) => (point ? (atk !== null && point.atk === atk) || (def !== null && point.def === def) : false)
  const m = point?.atk && point.def ? (typeChart[point.atk]?.[point.def] ?? 1) : null

  const tab = (r: number, c: number) => (rove.r === r && rove.c === c ? 0 : -1)
  const at = (r: number, c: number) => ({ "data-r": r, "data-c": c, tabIndex: tab(r, c) })

  const move = (e: KeyboardEvent<HTMLTableElement>) => {
    const from = (e.target as HTMLElement).closest<HTMLElement>("[data-r]")
    if (!from || e.ctrlKey || e.metaKey || e.altKey) return
    const r = Number(from.dataset.r)
    const c = Number(from.dataset.c)
    const last = ALL_TYPES.length
    let nr = r
    let nc = c
    if (e.key === "ArrowRight") nc = Math.min(c + 1, last)
    else if (e.key === "ArrowLeft") nc = Math.max(c - 1, 0)
    else if (e.key === "ArrowDown") nr = Math.min(r + 1, last)
    else if (e.key === "ArrowUp") nr = Math.max(r - 1, 0)
    else if (e.key === "Home") nc = 0
    else if (e.key === "End") nc = last
    else return
    e.preventDefault()
    if (nr === 0 && nc === 0) return
    table.current?.querySelector<HTMLElement>(`[data-r="${nr}"][data-c="${nc}"]`)?.focus()
  }

  return (
    <section id="tipos-chart" aria-label={t("tipos_full_chart")} className="mx-auto flex w-fit min-w-0 max-w-full flex-col gap-3">
      <div className="flex flex-col gap-2">
        <ul aria-label={t("tipos.legendAria")} className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-1.5 p-0 text-[0.8125rem] text-pk-surface-300">
          {LEGEND.map((r) => {
            const tn = tone(r.m)
            return (
              <li key={r.key} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="grid h-6 min-w-[2.25rem] place-items-center rounded px-1 text-[0.75rem] font-bold tabular-nums shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]" style={{ background: tn.bg, color: tn.fg }}>
                  {formatMultiplier(r.m, locale)}
                </span>
                {t(r.key)}
              </li>
            )
          })}
          {selected.length > 0 && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="grid h-6 min-w-[2.25rem] place-items-center rounded bg-white/[0.06]" style={{ boxShadow: `inset 0 0 0 2px ${MARK}` }} />
              {t("tipos.legendPicked")}
            </li>
          )}
        </ul>
        {/* The readout: the matchup under the pointer or the focus in words, so nobody traces a row and a column by eye. */}
        <p aria-live="polite" className="m-0 flex min-h-7 flex-wrap items-center gap-2 text-[0.8125rem] text-pk-surface-300">
          {point && point.atk && point.def && m !== null ? (
            <>
              <TypeChip type={point.atk} size="sm" />
              <span aria-hidden="true">→</span>
              <span className="sr-only">{t("tipos.against")}</span>
              <TypeChip type={point.def} size="sm" />
              <b className={`tabular-nums ${tone(m).fg === tone(1).fg ? "text-pk-surface-200" : ""}`} style={tone(m).fg === tone(1).fg ? undefined : { color: tone(m).fg }}>
                {formatMultiplier(m, locale)}
              </b>
              <span>{t(VERDICT[String(m)])}</span>
            </>
          ) : (
            <span className="text-pk-surface-500">{t("tipos.readoutIdle")}</span>
          )}
        </p>
      </div>

      <ScrollStrip
        wrapClassName="w-fit max-w-full"
        bgClassName="bg-pk-surface-950"
        arrowClassName="top-1.5 h-8 rounded-full"
        className="w-fit max-w-full overflow-auto rounded-xl bg-pk-surface-950 ring-1 ring-inset ring-white/[0.06]"
        onMouseLeave={() => setHover(null)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(null)
        }}
      >
        <table ref={table} onKeyDown={move} className="border-separate border-spacing-[2px] p-1.5">
          <caption className="sr-only">{t("tipos.chartCaption")}</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-30 bg-pk-surface-950 p-1 text-left align-bottom text-[0.75rem] font-medium leading-tight text-pk-surface-400">
                <span aria-hidden="true">
                  {t("tipos.axisAtk")} ↓<br />
                  {t("tipos.axisDef")} →
                </span>
              </th>
              {ALL_TYPES.map((def, ci) => {
                const on = selected.includes(def)
                return (
                  <th key={def} scope="col" className="sticky top-0 z-20 bg-pk-surface-950 p-0 pb-1">
                    <button
                      type="button"
                      {...at(0, ci + 1)}
                      onClick={() => onPick(def)}
                      onMouseEnter={() => setHover({ atk: null, def })}
                      onFocus={() => {
                        setRove({ r: 0, c: ci + 1 })
                        setFocus({ atk: null, def })
                      }}
                      title={label(def)}
                      aria-label={t("tipos.pickOne", { type: label(def) })}
                      aria-pressed={on}
                      className={`mx-auto grid h-7 w-7 place-items-center rounded-full text-white transition-opacity ${FOCUS} ${point && !lit(null, def) ? "opacity-45" : ""}`}
                      style={{ background: TYPE_COLORS[def], boxShadow: on ? `0 0 0 2px #0a0d13, 0 0 0 4px ${MARK}` : undefined } as CSSProperties}
                    >
                      <TypeGlyph type={def} size={on ? 16 : 14} />
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {ALL_TYPES.map((atk, ri) => {
              const rowOn = selected.includes(atk)
              return (
                <tr key={atk}>
                  <th scope="row" className="sticky left-0 z-10 bg-pk-surface-950 p-0 pr-1.5 text-left">
                    <button
                      type="button"
                      {...at(ri + 1, 0)}
                      onClick={() => onPick(atk)}
                      onMouseEnter={() => setHover({ atk, def: null })}
                      onFocus={() => {
                        setRove({ r: ri + 1, c: 0 })
                        setFocus({ atk, def: null })
                      }}
                      aria-label={t("tipos.pickOne", { type: label(atk) })}
                      aria-pressed={rowOn}
                      className={`flex rounded-[5px] transition-opacity ${rowOn ? "[&_*]:!font-extrabold" : ""} ${FOCUS} ${point && !lit(atk, null) ? "opacity-45" : ""}`}
                      style={{ boxShadow: rowOn ? `0 0 0 2px #0a0d13, 0 0 0 4px ${MARK}` : undefined }}
                    >
                      <span className="sm:hidden">
                        <TypeChip type={atk} size="md" showLabel={false} />
                      </span>
                      <span className="hidden sm:inline-flex">
                        <TypeChip type={atk} size="md" />
                      </span>
                    </button>
                  </th>
                  {ALL_TYPES.map((def, ci) => {
                    const mult = typeChart[atk]?.[def] ?? 1
                    const tn = tone(mult)
                    const cross = lit(atk, def)
                    const here = point?.atk === atk && point?.def === def
                    const colOn = selected.includes(def)
                    const shadows: string[] = []
                    if (here) shadows.push(`inset 0 0 0 2px ${MARK}`)
                    else if (cross) shadows.push("inset 0 0 0 1px rgba(241,245,249,.28)")
                    if (rowOn) shadows.push(`inset 0 2px 0 0 ${MARK}`, `inset 0 -2px 0 0 ${MARK}`)
                    if (colOn) shadows.push(`inset 2px 0 0 0 ${MARK}`, `inset -2px 0 0 0 ${MARK}`)
                    return (
                      <td
                        key={def}
                        {...at(ri + 1, ci + 1)}
                        onMouseEnter={() => setHover({ atk, def })}
                        onFocus={() => {
                          setRove({ r: ri + 1, c: ci + 1 })
                          setFocus({ atk, def })
                        }}
                        title={`${label(atk)} → ${label(def)}: ${formatMultiplier(mult, locale)}`}
                        className={`h-8 w-7 min-w-7 rounded-md p-0 text-center text-[0.75rem] font-bold tabular-nums tracking-tighter transition-[box-shadow,opacity] ${FOCUS}`}
                        style={{
                          background: tn.bg,
                          color: tn.fg,
                          opacity: point && !cross ? 0.55 : 1,
                          boxShadow: shadows.length ? shadows.join(", ") : undefined,
                        }}
                      >
                        <span aria-hidden="true">{mult === 1 ? "" : formatMultiplier(mult, locale)}</span>
                        <span className="sr-only">
                          {label(atk)} {t("tipos.against")} {label(def)}: {formatMultiplier(mult, locale)}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </ScrollStrip>
    </section>
  )
}
