"use client"
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { ScaleIcon, TableIcon } from "@boffmedia/ui"
import type { Pokemon } from "@/types/Pokemon"
import { ScreenShell } from "../_components/ScreenShell"
import { ConsultaTabs } from "../_components/ConsultaTabs"
import { EyesMark } from "../_components/DexBrand"
import { PageHead } from "../_components/PageHead"
import { Button, Segmented, TypeChips } from "../_components/ui"
import { formTypes, useCatalogue } from "../_hooks/useCatalogue"
import { parseTypes } from "./_utils/effectiveness"
import { TypePicker } from "./_components/TypePicker"
import TypeAnalysis from "./_components/TypeAnalysis"
import { TypingPokemon } from "./_components/TypingPokemon"
import FullTypeChart from "./_components/FullTypeChart"

type View = "analysis" | "chart"

/** The three quick picks of the empty state, by species name; one that the catalogue lacks is skipped. */
const QUICK_PICKS = ["Charizard", "Garchomp", "Unown"]

export default function TiposPage() {
  return (
    <ScreenShell>
      <ConsultaTabs current="tipos" />
      <Suspense fallback={null}>
        <Tipos />
      </Suspense>
    </ScreenShell>
  )
}

/**
 * Two views of the same data, switched in the page head (the Consulta row above stays the only tab row).
 * Análisis: pick a typing or a Pokémon and read the answer. Tabla completa: every single-type matchup,
 * whose headers open a type in the analysis. Both live in the URL (`?vista=tabla`, `?tipos=fire,flying`;
 * history.replaceState, no navigation), so either can be linked. Nothing is picked until the player picks.
 */
function Tipos() {
  const t = useTranslations("pokedex")
  const params = useSearchParams()
  const catalogue = useCatalogue()
  const [view, setView] = useState<View>(() => (params?.get("vista") === "tabla" ? "chart" : "analysis"))
  const [types, setTypes] = useState<string[]>(() => parseTypes(params?.get("tipos")))
  const [pokemon, setPokemon] = useState<Pokemon | null>(null)

  useEffect(() => {
    const url = new URL(window.location.href)
    if (types.length) url.searchParams.set("tipos", types.join(","))
    else url.searchParams.delete("tipos")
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

  const onPick = useCallback((next: string[], from: Pokemon | null) => {
    setTypes(next)
    setPokemon(from)
  }, [])

  const quick = useMemo(() => QUICK_PICKS.map((name) => catalogue.find((p) => p.name === name)).filter((p): p is Pokemon => Boolean(p)), [catalogue])

  return (
    <>
      <div ref={top} aria-hidden="true" className="-mb-[1.375rem] h-0 pk-compact:-mb-3" />
      <PageHead
        title={t("tipos_title")}
        hideTitle
        desc={view === "chart" ? t("tipos.chartDesc") : undefined}
        meta={
          <Segmented
            label={t("tipos.viewAria")}
            value={view}
            onChange={(v) => setView(v as View)}
            options={[
              {
                value: "analysis",
                label: (
                  <>
                    <ScaleIcon aria-hidden="true" className="h-3.5 w-3.5" />
                    {t("tipos.viewAnalysis")}
                  </>
                ),
              },
              {
                value: "chart",
                label: (
                  <>
                    <TableIcon aria-hidden="true" className="h-3.5 w-3.5" />
                    {t("tipos_full_chart")}
                  </>
                ),
              },
            ]}
          />
        }
      />

      {view === "analysis" ? (
        <div className="grid grid-cols-[17rem_minmax(0,1fr)] items-start gap-x-8 gap-y-5 pk-compact:grid-cols-1">
          <TypePicker selected={types} onPick={onPick} />
          {types.length > 0 ? (
            <div className="flex min-w-0 flex-col gap-7">
              <TypeAnalysis types={types} pokemon={pokemon} />
              <TypingPokemon types={types} />
            </div>
          ) : (
            <section aria-labelledby="tipos-empty" className="flex min-w-0 flex-col items-start gap-4 rounded-xl bg-white/[0.02] p-6">
              <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-xl bg-pk-band">
                <EyesMark size="sm" />
              </span>
              <p id="tipos-empty" className="m-0 max-w-[32ch] text-[1.0625rem] leading-[1.5] text-pk-tx-1">
                {t("tipos.empty")}
              </p>
              {quick.length > 0 && (
                <ul aria-label={t("tipos.quickAria")} className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {quick.map((p) => (
                    <li key={p.dex}>
                      <Button variant="neutral" size="md" onClick={() => onPick(formTypes(p), p)}>
                        {p.name}
                        <TypeChips types={formTypes(p)} size="sm" showLabel={false} className="flex" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      ) : (
        <FullTypeChart
          selected={types}
          onPick={(tp) => {
            onPick([tp], null)
            setView("analysis")
          }}
        />
      )}
    </>
  )
}
