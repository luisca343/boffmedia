"use client"
import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { ScaleIcon, TableIcon } from "@boffmedia/ui"
import { ScreenShell } from "../_components/ScreenShell"
import { PageHead } from "../_components/PageHead"
import { TypeChip } from "../_components/ui"
import { TYPE_LABEL_KEYS } from "../_utils/typeColors"
import { parseTypes } from "./_utils/effectiveness"
import { FOCUS, TypePicker } from "./_components/TypePicker"
import TypeAnalysis from "./_components/TypeAnalysis"
import { TypingPokemon } from "./_components/TypingPokemon"
import FullTypeChart from "./_components/FullTypeChart"

type View = "analysis" | "chart"

export default function TiposPage() {
  return (
    <ScreenShell>
      <Suspense fallback={null}>
        <Tipos />
      </Suspense>
    </ScreenShell>
  )
}

/**
 * Two views of the same data. Análisis: pick a typing, read it from both sides, see who has it.
 * Tabla: every single-type matchup, for reference; its headers open a type in the analysis.
 * Both live in the URL (`?vista=tabla`, `?tipos=fire,flying`; history.replaceState, no
 * navigation), so either can be linked.
 */
function Tipos() {
  const t = useTranslations("pokedex")
  const params = useSearchParams()
  const [view, setView] = useState<View>(() => (params?.get("vista") === "tabla" ? "chart" : "analysis"))
  const [types, setTypes] = useState<string[]>(() => {
    const parsed = parseTypes(params?.get("tipos"))
    return parsed.length ? parsed : ["fire"]
  })

  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set("tipos", types.join(","))
    if (view === "chart") url.searchParams.set("vista", "tabla")
    else url.searchParams.delete("vista")
    const next = `${url.pathname}${url.search}`
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", next)
  }, [types, view])

  // Switching views starts the new one at its top (the table can be scrolled far down).
  const top = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    // Only the screen's own scroller: scrollIntoView would also scroll the app frame around it.
    top.current?.closest("main")?.scrollTo({ top: 0 })
  }, [view])

  const typing = types.map((tp) => t(TYPE_LABEL_KEYS[tp])).join(" / ")
  const tab = (v: View) =>
    `inline-flex items-center gap-2 rounded-[7px] px-3.5 py-2 text-[0.8125rem] font-medium transition-colors ${FOCUS} ${
      view === v
        ? "bg-pk-primary-400/[0.14] text-pk-primary-200 shadow-[inset_0_0_0_1px_rgba(249,115,22,0.3)]"
        : "text-pk-surface-400 hover:bg-white/[0.04] hover:text-pk-surface-100"
    }`

  return (
    <>
      <div ref={top} aria-hidden="true" className="-mb-[1.375rem] h-0" />
      <PageHead
        title={t("tipos_title")}
        desc={view === "analysis" ? t("tipos.desc") : t("tipos.chartDesc")}
        meta={
          <div role="group" aria-label={t("tipos.viewAria")} className="flex gap-1 rounded-[10px] bg-white/[0.02] p-1 ring-1 ring-inset ring-white/[0.05]">
            <button type="button" aria-pressed={view === "analysis"} onClick={() => setView("analysis")} className={tab("analysis")}>
              <ScaleIcon className="h-3.5 w-3.5" />
              {t("tipos.viewAnalysis")}
            </button>
            <button type="button" aria-pressed={view === "chart"} onClick={() => setView("chart")} className={tab("chart")}>
              <TableIcon className="h-3.5 w-3.5" />
              {t("tipos_full_chart")}
            </button>
          </div>
        }
      />

      {view === "analysis" ? (
        <>
          <section aria-labelledby="tipos-pick" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 id="tipos-pick" className="m-0 font-pk-display text-[1.375rem] font-bold tracking-tight text-pk-surface-50">
                <span className="sr-only">{t("tipos.pickTitle")}: </span>
                {typing}
              </h2>
              <span className="flex gap-1" aria-hidden="true">
                {types.map((tp) => (
                  <TypeChip key={tp} type={tp} size="md" showLabel={false} />
                ))}
              </span>
              <span className="text-[0.8125rem] text-pk-surface-400">{t("tipos.pickHint")}</span>
            </div>
            <TypePicker selected={types} onChange={setTypes} />
          </section>
          <TypeAnalysis types={types} />
          <TypingPokemon types={types} />
        </>
      ) : (
        <FullTypeChart
          selected={types}
          onPick={(tp) => {
            setTypes([tp])
            setView("analysis")
          }}
        />
      )}
    </>
  )
}
