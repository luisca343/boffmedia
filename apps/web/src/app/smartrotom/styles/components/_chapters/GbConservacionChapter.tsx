"use client"

import * as React from "react"
import { IncidentsView, initialIncidentsState, type IncidentsViewState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/incidencias"
import { WorksView, initialWorksState, type WorksViewState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/obras"
import { GpsView, initialGpsState, type GpsViewState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/gps"
import { HistoryView, initialHistoryState, type HistoryViewState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/historial"
import { PlanoMap } from "@/app/smartrotom/gobierno/_components/administracion/viaria/plano/PlanoMap"
import { RestrictionList } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/RestrictionList"
import { RoadStatus } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/RoadStatus"
import { WorkStages } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/WorkStages"
import { FIT } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import { planTrip } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import type { IssueState, Network, ViariaResult } from "@/app/smartrotom/gobierno/_types/viaria"
import { Section, Sample } from "../showcase-shared"
import { GB_DEMO } from "./gb-demo"
import { useGbViaria } from "./gb-viaria-hook"
import { gbCommands } from "./gb-reducers"
import { RECORRIDO_STEPS } from "./gb-recorrido"
import { GbFullFrame } from "./GbFullFrame"

/** The sample's own data. Every id comes from GB_DEMO; the sample never reads a real network. */
const SEED = GB_DEMO.network
const FROM = GB_DEMO.scenario.from
const TO = GB_DEMO.scenario.to
const WORK = SEED.works[0]
const ISSUE = SEED.issues[0]
const WORK_SEG = WORK?.segmentId ?? SEED.segments[0]?.id ?? ""

/** Issue transitions by target state. Each one is one domain command. */
const ADVANCE: Record<IssueState, (net: Network, id: string) => ViariaResult> = {
  pending: (n, id) => gbCommands.reopenIssue(n, id),
  review: (n, id) => gbCommands.reviewIssue(n, id),
  resolved: (n, id) => gbCommands.resolveIssue(n, id),
}

/** The sample's state after the recorrido: a work started, a cut confirmed, the work finished. */
const FINISHED: Network = RECORRIDO_STEPS.reduce<Network>((net, step) => {
  const r = step.run(net)
  if (!r.ok) throw new Error(`muestra de conservación: ${r.error}`)
  return r.network
}, SEED)

export function GbConservacionChapter() {
  return (
    <>
      <Section id="gb-cons-incidencia" kicker="Gobierno" title="Incidencia" lead={<>Un parte con prioridad, tramo y elemento posible. La inspección solo declara lo que ha revisado: el resto sigue «pendiente de inspección».</>}>
        <Sample title="Incidencias con un parte elegido" code="<IncidentsView />" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 620 }}>
            <IncidentSpecimen idPrefix="gb-cons-inc" />
          </div>
        </Sample>
      </Section>

      <Section id="gb-cons-obra" kicker="Gobierno" title="Obra" lead={<>Una obra programada se inicia, se pausa, se reanuda o se cancela. Cada transición queda en su registro; ninguna ocurre por el reloj.</>}>
        <Sample title="Obra con desvío y registro" code="<WorksView />" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 620 }}>
            <WorksSpecimen idPrefix="gb-cons-obr" />
          </div>
        </Sample>
      </Section>

      <Section id="gb-cons-finalizacion" kicker="Gobierno" title="Finalización con corte independiente" lead={<>«Finalizar expediente» retira solo el cierre de la obra. Si había un corte físico en el mismo tramo, el tramo sigue no transitable.</>}>
        <Sample title="Tras finalizar la obra" code="<RoadStatus /> · <RestrictionList />" app="gb" canvas col>
          <FinishedSpecimen />
        </Sample>
      </Section>

      <Section id="gb-cons-vista-incidencias" kicker="Gobierno" title="Vista completa · Incidencias" lead={<>La pantalla de incidencias a 1480 px sobre el contenedor de muestra.</>}>
        <Sample title="Incidencias · 1480 px" code="<GbFullFrame /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <GbFullFrame active="Incidencias">
              <IncidentSpecimen idPrefix="gb-cons-full-inc" />
            </GbFullFrame>
          </div>
        </Sample>
      </Section>

      <Section id="gb-cons-vista-obras" kicker="Gobierno" title="Vista completa · Obras" lead={<>La pantalla de obras a 1480 px sobre el contenedor de muestra.</>}>
        <Sample title="Obras · 1480 px" code="<GbFullFrame /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <GbFullFrame active="Obras">
              <WorksSpecimen idPrefix="gb-cons-full-obr" />
            </GbFullFrame>
          </div>
        </Sample>
      </Section>

      <Section id="gb-cons-recorrido" kicker="Gobierno" title="Vista completa · Recorrido" lead={<>Un mismo recorrido en una pantalla: iniciar la obra con cierre, confirmar un corte físico independiente y finalizar la obra. El plano, el itinerario, la primera indicación y el historial cambian en cada paso.</>}>
        <Sample title="Obras · 1480 px" code="<GbFullFrame /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <GbFullFrame active="Obras">
              <Recorrido />
            </GbFullFrame>
          </div>
        </Sample>
      </Section>
    </>
  )
}

function IncidentSpecimen({ idPrefix }: { idPrefix: string }) {
  const demo = useGbViaria()
  const [state, setState] = React.useState<IncidentsViewState>({ ...initialIncidentsState, selectedId: ISSUE?.id ?? null })
  const [error, setError] = React.useState<string | null>(null)
  const run = (fn: (n: Network) => ViariaResult) => setError(demo.apply(fn))
  return (
    <IncidentsView
      net={demo.net}
      state={state}
      onChange={setState}
      idPrefix={idPrefix}
      error={error}
      onReport={(d) => run((n) => gbCommands.reportIssue(n, d))}
      onAdvance={(id, to) => run((n) => ADVANCE[to](n, id))}
      onConfirmCut={(id) => run((n) => gbCommands.confirmCut(n, id))}
      onCreateReport={(assetId) => run((n) => gbCommands.reportAnomaly(n, assetId))}
    />
  )
}

function WorksSpecimen({ idPrefix }: { idPrefix: string }) {
  const demo = useGbViaria()
  const [state, setState] = React.useState<WorksViewState>({ ...initialWorksState, selectedId: WORK?.id ?? null })
  const [error, setError] = React.useState<string | null>(null)
  const run = (fn: (n: Network) => ViariaResult) => setError(demo.apply(fn))
  return (
    <WorksView
      net={demo.net}
      state={state}
      onChange={setState}
      idPrefix={idPrefix}
      error={error}
      onSchedule={(d) => run((n) => gbCommands.scheduleWork(n, d))}
      onTransition={(id, to) => run((n) => gbCommands.transitionWork(n, id, to))}
    />
  )
}

function FinishedSpecimen() {
  const status = segmentStatus(FINISHED, WORK_SEG)
  const causes = FINISHED.causes.filter((c) => c.segmentId === WORK_SEG)
  return (
    <div className="flex flex-col gap-4 p-6">
      <WorkStages state="finished" closes={false} />
      <RoadStatus status={status} />
      <RestrictionList causes={causes} />
    </div>
  )
}

/** The recorrido: the plan, the itinerary, the first indication and the history change in one sequence. */
function Recorrido() {
  const demo = useGbViaria()
  const [done, setDone] = React.useState(0)
  const [error, setError] = React.useState<string | null>(null)
  const [gps, setGps] = React.useState<GpsViewState>({ ...initialGpsState, from: FROM, to: TO, plannedVersion: SEED.version })
  const [hist, setHist] = React.useState<HistoryViewState>(initialHistoryState)
  const plan = planTrip(demo.net, FROM, TO)
  const route = plan.state === "ready" ? plan.trip.segmentIds : []
  const labels = ["Iniciar la obra con cierre", "Confirmar corte físico independiente", "Finalizar la obra"]

  const play = (i: number) => {
    const step = RECORRIDO_STEPS[i]
    const message = demo.apply(step.run)
    if (message) setError(message)
    else {
      setError(null)
      setDone(i + 1)
    }
  }
  const reset = () => {
    demo.reset()
    setDone(0)
    setError(null)
    setGps({ ...initialGpsState, from: FROM, to: TO, plannedVersion: SEED.version })
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-4" data-view="recorrido">
      <header className="flex flex-wrap items-center gap-2">
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => play(i)}
            disabled={i !== done}
            className="px-3 py-2 text-sm"
            style={{ border: "1px solid var(--i)", background: i < done ? "var(--ok)" : "var(--p)", color: i < done ? "#fff" : "var(--i)", opacity: i !== done ? 0.5 : 1 }}
          >
            {i + 1}. {label}
          </button>
        ))}
        <button type="button" onClick={reset} className="px-3 py-2 text-sm" style={{ border: "1px solid var(--h)" }}>Reiniciar</button>
        {error ? <span role="alert" className="text-sm" style={{ color: "var(--bad)" }}>{error}</span> : null}
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-4 overflow-auto">
        <div className="flex min-h-0 flex-col gap-3">
          <div className="relative h-[300px] w-full overflow-hidden" style={{ border: "1px solid var(--h)" }}>
            <PlanoMap
              net={demo.net}
              idPrefix="gb-cons-rec-map"
              label="Plano del recorrido"
              selectedSegmentId={WORK_SEG}
              selectedNodeId={null}
              route={route}
              alternative={[]}
              layers={{ inventory: false, incidents: true, works: true }}
              viewport={FIT}
              onViewport={() => undefined}
              onSelectSegment={() => undefined}
              onSelectNode={() => undefined}
            />
          </div>
          <RoadStatus status={segmentStatus(demo.net, WORK_SEG)} />
          <RestrictionList causes={demo.net.causes.filter((c) => c.segmentId === WORK_SEG)} />
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <GpsView net={demo.net} state={gps} onChange={setGps} idPrefix="gb-cons-rec-gps" onRecalculate={() => setGps({ ...gps, step: 0, plannedVersion: demo.net.version })} />
          <HistoryView net={demo.net} state={hist} onChange={setHist} idPrefix="gb-cons-rec-hist" scopeLabel="Muestra" />
        </div>
      </div>
    </div>
  )
}
