"use client"
import { useState, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { typeChart } from "../../dexUtils"
import { TypeChip, TypeGlyph } from "../../_components/ui"
import { TYPE_LABEL_KEYS, ALL_TYPES, TYPE_COLORS } from "../../_utils/typeColors"
import { tone } from "../_utils/effectiveness"
import { FOCUS } from "./TypePicker"

const LEGEND = [
  { m: 2, key: "chart_super_effective" },
  { m: 0.5, key: "chart_not_effective" },
  { m: 0, key: "chart_no_effect" },
  { m: 1, key: "eff_normal" },
]
const VERDICT: Record<string, string> = { "2": "chart_super_effective", "0.5": "chart_not_effective", "0": "chart_no_effect", "1": "chart_normal_damage" }

/**
 * Every single-type matchup, attacker by row, defender by column, in the page's multiplier
 * colours. Hovering a cell reads the matchup out in words above the table; a row or column
 * header opens that type in the analysis view. Header row and attacker column stay
 * pinned while the table scrolls, so on a phone each number still traces back to its types.
 */
export default function FullTypeChart({ selected, onPick }: { selected: string[]; onPick: (type: string) => void }) {
  const t = useTranslations("pokedex")
  const [hover, setHover] = useState<{ atk: string; def: string } | null>(null)
  const label = (tp: string) => t(TYPE_LABEL_KEYS[tp])
  const lit = (atk: string | null, def: string | null) => (hover ? hover.atk === atk || hover.def === def : false)

  const m = hover ? (typeChart[hover.atk]?.[hover.def] ?? 1) : null

  return (
    <section id="tipos-chart" aria-label={t("tipos_full_chart")} className="flex min-w-0 flex-col gap-3">

      <div className="flex flex-col gap-2">
        <ul aria-label={t("tipos.legendAria")} className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-1.5 p-0 text-[0.8125rem] text-pk-surface-300">
          {LEGEND.map((r) => {
            const tn = tone(r.m)
            return (
              <li key={r.key} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded text-[0.8125rem] font-bold shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]" style={{ background: tn.bg, color: tn.fg }}>
                  {tn.glyph}
                </span>
                {t(r.key)}
              </li>
            )
          })}
        </ul>
        {/* The readout: the hovered matchup in words, so nobody has to trace a row and a column by eye. */}
        <p aria-live="polite" className="m-0 flex min-h-7 flex-wrap items-center gap-2 text-[0.8125rem] text-pk-surface-300">
          {hover && m !== null ? (
            <>
              <TypeChip type={hover.atk} size="sm" />
              <span aria-hidden="true">→</span>
              <span className="sr-only">{t("tipos.against")}</span>
              <TypeChip type={hover.def} size="sm" />
              <b className={`tabular-nums ${tone(m).fg === tone(1).fg ? "text-pk-surface-200" : ""}`} style={tone(m).fg === tone(1).fg ? undefined : { color: tone(m).fg }}>
                ×{tone(m).glyph || "1"}
              </b>
              <span>{t(VERDICT[String(m)])}</span>
            </>
          ) : (
            <span className="text-pk-surface-500">{t("tipos.readoutIdle")}</span>
          )}
        </p>
      </div>

      <div className="w-fit max-w-full overflow-auto rounded-xl bg-pk-surface-950 ring-1 ring-inset ring-white/[0.06]" onMouseLeave={() => setHover(null)}>
        <table className="border-separate border-spacing-[3px] p-1.5">
          <caption className="sr-only">{t("tipos.chartCaption")}</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-30 bg-pk-surface-950 p-1 text-left align-bottom text-[0.6875rem] font-medium leading-tight text-pk-surface-500">
                <span aria-hidden="true">
                  {t("tipos.axisAtk")} ↓<br />
                  {t("tipos.axisDef")} →
                </span>
              </th>
              {ALL_TYPES.map((def) => {
                const on = selected.includes(def)
                return (
                  <th key={def} scope="col" className="sticky top-0 z-20 bg-pk-surface-950 p-0 pb-1">
                    <button
                      type="button"
                      onClick={() => onPick(def)}
                      title={label(def)}
                      aria-label={t("tipos.pickOne", { type: label(def) })}
                      aria-pressed={on}
                      className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-white transition-opacity ${FOCUS} ${hover && !lit(null, def) ? "opacity-45" : ""}`}
                      style={{ background: TYPE_COLORS[def], boxShadow: on ? "0 0 0 2px #0a0d13, 0 0 0 4px #f1f5f9" : undefined } as CSSProperties}
                    >
                      <TypeGlyph type={def} size={15} />
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {ALL_TYPES.map((atk) => {
              const on = selected.includes(atk)
              return (
                <tr key={atk}>
                  <th scope="row" className="sticky left-0 z-10 bg-pk-surface-950 p-0 pr-1.5 text-left">
                    <button
                      type="button"
                      onClick={() => onPick(atk)}
                      aria-label={t("tipos.pickOne", { type: label(atk) })}
                      aria-pressed={on}
                      className={`flex rounded-[5px] transition-opacity ${FOCUS} ${hover && !lit(atk, null) ? "opacity-45" : ""}`}
                      style={{ boxShadow: on ? "0 0 0 2px #0a0d13, 0 0 0 4px #f1f5f9" : undefined }}
                    >
                      <span className="sm:hidden">
                        <TypeChip type={atk} size="md" showLabel={false} />
                      </span>
                      <span className="hidden sm:inline-flex">
                        <TypeChip type={atk} size="md" />
                      </span>
                    </button>
                  </th>
                  {ALL_TYPES.map((def) => {
                    const mult = typeChart[atk]?.[def] ?? 1
                    const tn = tone(mult)
                    const cross = lit(atk, def)
                    const here = hover?.atk === atk && hover?.def === def
                    return (
                      <td
                        key={def}
                        onMouseEnter={() => setHover({ atk, def })}
                        title={`${label(atk)} → ${label(def)}: ×${mult}`}
                        className="h-9 w-9 min-w-9 rounded-md p-0 text-center text-[0.9375rem] font-bold tabular-nums transition-[box-shadow,opacity]"
                        style={{
                          background: tn.bg,
                          color: tn.fg,
                          opacity: hover && !cross ? 0.55 : 1,
                          boxShadow: here ? "inset 0 0 0 2px #f1f5f9" : cross ? "inset 0 0 0 1px rgba(241,245,249,.28)" : undefined,
                        }}
                      >
                        <span aria-hidden="true">{tn.glyph}</span>
                        <span className="sr-only">×{mult}</span>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
