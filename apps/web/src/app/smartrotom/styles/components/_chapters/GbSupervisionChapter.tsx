"use client"

import * as React from "react"
import { Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { GpsView, initialGpsState, type GpsViewState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/gps"
import { HistoryView, initialHistoryState, type HistoryViewState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/historial"
import { buildHistoryExport } from "@/app/smartrotom/gobierno/_utils/viaria/historyExport"
import { startWork } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { Section, Sample } from "../showcase-shared"
import { GB_DEMO } from "./gb-demo"
import { useGbViaria } from "./gb-viaria-hook"
import { gbCommands } from "./gb-reducers"
import { GbFullFrame } from "./GbFullFrame"

/** Said beside the export example: the operators are numbered, real names never leave the app. */
const ACTOR_SAMPLE_NOTE = "Los responsables aparecen numerados (operador-1, operador-2…). Ningún nombre real sale en la exportación."

/** The sample's own data. Nothing here is a real road, a real operator or a real position. */
const SEED = GB_DEMO.network
const FROM = GB_DEMO.scenario.from
const TO = GB_DEMO.scenario.to
const WORK = SEED.works[0]

/** The sample network after the work was started and finished, so the history has a few entries. */
const WORKED: Network = (() => {
  const started = gbCommands.transitionWork(SEED, WORK?.id ?? "", "active")
  if (!started.ok) return SEED
  const finished = gbCommands.transitionWork(started.network, WORK?.id ?? "", "finished")
  return finished.ok ? finished.network : started.network
})()

/** Every segment that touches the origin is closed: the driver's guide then has no route, and says so. */
const ISOLATED: Network = SEED.segments
  .filter((s) => s.from === FROM || s.to === FROM)
  .reduce<Network>((net, s) => {
    const r = gbCommands.closeSegment(net, s.id, "both", "Corte de muestra")
    return r.ok ? r.network : net
  }, SEED)

export function GbSupervisionChapter() {
  return (
    <>
      <Section id="gb-sup-guia" kicker="Gobierno" title="Guía pública" lead={<>La guía que ve el conductor: nombres visibles, el primer tramo y la distancia. Ningún cruce oculto aparece por su nombre, y no hay accesos a la administración.</>}>
        <Sample title="Guía con ruta" code="<GpsView audience=&quot;public&quot; />" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 560 }}>
            <PublicGuide net={SEED} idPrefix="gb-sup-guia-gps" />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sup-sin-ruta" kicker="Gobierno" title="Sin ruta" lead={<>Cuando ningún tramo abierto une los puntos, la guía lo dice. No muestra un trayecto antiguo ni inventa una alternativa.</>}>
        <Sample title="Origen aislado por cierres" code="<GpsView audience=&quot;public&quot; /> sin camino" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 420 }}>
            <PublicGuide net={ISOLATED} idPrefix="gb-sup-sin-gps" />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sup-historico" kicker="Gobierno" title="Histórico" lead={<>El libro de actuaciones, del más reciente al más antiguo. Buscar por acción, vía, motivo o responsable, y paginar.</>}>
        <Sample title="Historial tras una obra" code="<HistoryView />" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 560 }}>
            <LedgerSpecimen idPrefix="gb-sup-hist" selected={null} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sup-detalle" kicker="Gobierno" title="Detalle" lead={<>Una versión histórica muestra antes y después, y avisa de que no es la ficha actual.</>}>
        <Sample title="Detalle de una actuación" code="<HistoryView /> con selección" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 560 }}>
            <LedgerSpecimen idPrefix="gb-sup-det" selected={WORKED.audit.at(-1)?.version ?? null} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sup-conflicto" kicker="Gobierno" title="Conflicto de versión" lead={<>Si la red cambió desde que se abrió la pantalla, el cambio se rechaza y no se sobrescribe lo ajeno.</>}>
        <Sample title="Versión obsoleta" code="startWork(red, id, ctx, versiónAnterior)" app="gb" canvas col>
          <div className="flex flex-col gap-3 p-6">
            <Why>{`La red está en la versión ${WORKED.version}. Revisa los cambios antes de confirmar: el tuyo se ha rechazado.`}</Why>
            <p className="text-sm">{startConflictText()}</p>
          </div>
        </Sample>
      </Section>

      <Section id="gb-sup-exportacion" kicker="Gobierno" title="Exportación de ejemplo" lead={<>Un JSON con las actuaciones de la vista, saneado: sin secretos, sin coordenadas privadas y con los responsables numerados. Este ejemplo usa datos sintéticos.</>}>
        <Sample title="Exportación de muestra" code="buildHistoryExport(entradas, ámbito)" app="gb" canvas padded={false}>
          <pre className="mono m-0 max-h-[360px] overflow-auto whitespace-pre p-4 text-xs" style={{ background: "var(--p)" }}>{buildHistoryExport(WORKED.audit.slice(0, 2), { scope: "Muestra sintética", networkVersion: WORKED.version })}</pre>
          <p className="p-4 text-xs" style={{ color: "var(--m)" }}>{ACTOR_SAMPLE_NOTE}</p>
        </Sample>
      </Section>

      <Section id="gb-sup-vista-gps" kicker="Gobierno" title="Vista completa · Vista GPS" lead={<>La vista GPS del operador a 1480 px, con los saltos al plano, las incidencias y las obras.</>}>
        <Sample title="Vista GPS · 1480 px" code="<GbFullFrame /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <GbFullFrame active="Vista GPS">
              <OperatorGps />
            </GbFullFrame>
          </div>
        </Sample>
      </Section>

      <Section id="gb-sup-vista-historial" kicker="Gobierno" title="Vista completa · Historial" lead={<>El historial a 1480 px sobre la red de muestra, con exportación de la lista filtrada.</>}>
        <Sample title="Historial · 1480 px" code="<GbFullFrame /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <GbFullFrame active="Historial">
              <LedgerSpecimen idPrefix="gb-sup-full-hist" selected={null} full />
            </GbFullFrame>
          </div>
        </Sample>
      </Section>
    </>
  )
}

/** The driver's guide: the public audience, no jumps, only the advertised names. */
function PublicGuide({ net, idPrefix }: { net: Network; idPrefix: string }) {
  const [state, setState] = React.useState<GpsViewState>({ ...initialGpsState, from: FROM, to: TO, plannedVersion: net.version })
  return <GpsView net={net} state={state} onChange={setState} idPrefix={idPrefix} audience="public" />
}

function OperatorGps() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<GpsViewState>({ ...initialGpsState, from: FROM, to: TO, plannedVersion: demo.net.version })
  return <GpsView net={demo.net} state={state} onChange={setState} idPrefix="gb-sup-full-gps" onRecalculate={() => setState({ ...state, step: 0, plannedVersion: demo.net.version })} onJump={() => undefined} />
}

function LedgerSpecimen({ idPrefix, selected, full }: { idPrefix: string; selected: number | null; full?: boolean }) {
  const [state, setState] = React.useState<HistoryViewState>({ ...initialHistoryState, selected })
  return <HistoryView net={WORKED} state={state} onChange={setState} idPrefix={idPrefix} scopeLabel={full ? "Red viaria · muestra" : "Muestra"} onExport={() => undefined} onOpenObject={() => undefined} />
}

/** The conflict as the domain reports it: a stale expected version is refused before any change is written. */
function startConflictText(): string {
  const r = startWork(SEED, WORK?.id ?? "", { actor: "Revisión · demo", at: "2026-12-17T12:00:00" }, SEED.version - 1)
  return r.ok ? "Sin conflicto." : `Resultado del dominio: ${r.error}.`
}
