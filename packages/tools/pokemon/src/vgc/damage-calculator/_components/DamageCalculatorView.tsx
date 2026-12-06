"use client"

import { VgcRoot } from "../../routing";

import * as React from "react"
import { lazy, Suspense, useState } from "react"
import { useVgcT } from "../../i18n";
import { LoadingState, Select, ToolHeader, ToolActions } from "@boffmedia/ui"
import { HeaderTabs } from "../../../header-tabs"
import { useToolActionLabels } from "../../../tool-action-labels"
import { useCalculatorStore } from "../_store/calculatorStore"
import { DEFAULT_FIELD, defaultPokemon } from "../_store/slices/calcSlice"
import { useChampionsRegulations } from "../../meta/_hooks/useChampionsRegulations"
import { useCalcUrlSync } from "../_hooks/useCalcUrlSync"
import { CombatView } from "../_components/CombatView"

// Heavy tab views — code-split.
const MatrixView = lazy(() => import("../_components/MatrixView").then((m) => ({ default: m.MatrixView })))
const SpeedView = lazy(() => import("../_components/SpeedView").then((m) => ({ default: m.SpeedView })))
const TypesView = lazy(() => import("../_components/TypesView").then((m) => ({ default: m.TypesView })))
const SavedDrawer = lazy(() => import("../_components/SavedDrawer").then((m) => ({ default: m.SavedDrawer })))

type TabId = "combate" | "matriz" | "velocidad" | "tipos"

function TabFallback() {
  const t = useVgcT("calc")
  return <LoadingState size="panel" title={t("states.loading")} />
}

function DamageCalcShell() {
  const t = useVgcT("calc")
  const {
    regulation, setRegulation, setUseChampions, saved, hydrateFromStorage, loadSavedAsTeam,
    setPoke1, setPoke2, setField, setActiveMove1, setActiveMove2,
  } = useCalculatorStore()
  const actionLabels = useToolActionLabels()
  const regs = useChampionsRegulations()
  const { copyShareLink, linkCopied } = useCalcUrlSync()

  const [tab, setTab] = useState<TabId>("combate")
  const [savedOpen, setSavedOpen] = useState(false)

  // The bar's saves list reads the same `boffmedia_saved_teams` entries the
  // drawer manages, so hydrate here too, not only when the drawer opens.
  React.useEffect(() => { hydrateFromStorage() }, [hydrateFromStorage])

  const reset = () => {
    setPoke1(defaultPokemon("Incineroar"))
    setPoke2(defaultPokemon("Sneasler"))
    setField(DEFAULT_FIELD)
    setActiveMove1(null)
    setActiveMove2(null)
  }

  return (
    <div className="flex min-w-0 flex-col" style={{ minHeight: "var(--tool-vh, 100dvh)" }}>
      {/* One bar: the tool's name as the page h1, the view switch inline, the
          Reglamento scope, then one primary (Guardar), Compartir quiet, Restablecer
          an icon. `--tool-sticky-top` keeps it under the host chrome in both hosts. */}
      <ToolHeader
        density="bar"
        title={t("title")}
        tabs={
          <HeaderTabs
            aria-label={t("title")}
            value={tab}
            onChange={(v) => setTab(v as TabId)}
            tabs={[
              { value: "combate", label: t("tabs.combate") },
              { value: "matriz", label: t("tabs.matriz") },
              { value: "velocidad", label: t("tabs.velocidad") },
              { value: "tipos", label: t("tabs.tipos") },
            ]}
          />
        }
        context={
          regs.length > 0 ? (
            <Select
              value={regulation}
              label={t("regulation")}
              labelPosition="inside"
              size="sm"
              onChange={(v) => {
                setRegulation(v)
                setUseChampions(true)
              }}
              // Every entry here is a Champions regulation, so the shared
              // "[Gen 9 Champions]" prefix is noise; the value stays the formatId.
              options={regs.map((r) => ({ value: r.formatId, label: r.name.replace(/^\[[^\]]+\]\s*/, "") }))}
              // `Select` is full-width by default; in a bar that eats the row. The
              // cap keeps the long "[Gen 9 Champions] VGC 2026 Reg M-A" names from
              // pushing the actions onto a second row at 1280.
              className="w-auto min-w-[14rem] max-w-[22rem]"
            />
          ) : undefined
        }
        actions={
          <ToolActions
            labels={{ ...actionLabels, share: linkCopied ? t("shareCopied") : actionLabels.share }}
            primary="save"
            onShare={copyShareLink}
            onSave={() => setSavedOpen(true)}
            saves={saved.map((s) => ({ id: String(s.id), name: s.name, updatedAt: Date.parse(s.savedAt) || undefined }))}
            onLoadSave={(id) => loadSavedAsTeam(Number(id))}
            onReset={reset}
          />
        }
      />

      {/* Body */}
      <div className="flex-1 px-[clamp(1.125rem,2.4vw,2.5rem)] pb-[3.75rem] pt-5">
        {tab === "combate" && <CombatView />}
        {tab === "matriz" && (
          <Suspense fallback={<TabFallback />}>
            <MatrixView />
          </Suspense>
        )}
        {tab === "velocidad" && (
          <Suspense fallback={<TabFallback />}>
            <SpeedView />
          </Suspense>
        )}
        {tab === "tipos" && (
          <Suspense fallback={<TabFallback />}>
            <TypesView />
          </Suspense>
        )}
      </div>

      {savedOpen && (
        <Suspense fallback={null}>
          <SavedDrawer onClose={() => setSavedOpen(false)} />
        </Suspense>
      )}
    </div>
  )
}

function CalcScreen() {
  return (
    <Suspense>
      <DamageCalcShell />
    </Suspense>
  )
}

/**
 * The registry mounts this component straight out of the manifest, so it brings
 * its own router root. Under a host that already provided one (apps/web wraps
 * its routes in `VgcNavProvider`) this is a pass-through — see `VgcRoot`.
 */
export function DamageCalculatorView() {
  return (
    <VgcRoot initialHref="/pokemon/vgc/damage-calculator">
      <CalcScreen />
    </VgcRoot>
  )
}
