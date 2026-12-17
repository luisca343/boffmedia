"use client"

import * as React from "react"
import { Button, SelectField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { ClosureReview } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/ClosureReview"
import { RoadLegend } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/RoadLegend"
import { PlanoMap } from "@/app/smartrotom/gobierno/_components/administracion/viaria/plano/PlanoMap"
import { PlanoIndex } from "@/app/smartrotom/gobierno/_components/administracion/viaria/plano/PlanoIndex"
import { NodeFile } from "@/app/smartrotom/gobierno/_components/administracion/viaria/plano/NodeFile"
import { SegmentFile } from "@/app/smartrotom/gobierno/_components/administracion/viaria/plano/SegmentFile"
import { RouteComparison } from "@/app/smartrotom/gobierno/_components/administracion/viaria/plano/RouteComparison"
import { PlanoView, startPlano, type PlanoState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/plano/PlanoView"
import { CarreterasView, initialCarreterasState, type CarreterasState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/carreteras/CarreterasView"
import { isolatesOnClose } from "@/app/smartrotom/gobierno/_utils/viaria/roundabout"
import { planTrip } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { roadTotals } from "@/app/smartrotom/gobierno/_utils/viaria/roads"
import { isClosed } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { FIT } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { Sample, Section } from "../showcase-shared"
import { GB_DEMO } from "./gb-demo"
import { useGbViaria } from "./gb-viaria-hook"
import { GbFullFrame } from "./GbFullFrame"

/** The synthetic sample's own trip, and the few ids the specimens point at. All come from GB_DEMO. */
const SEED = GB_DEMO.network
const FROM = GB_DEMO.scenario.from
const TO = GB_DEMO.scenario.to
const TRIP = planTrip(SEED, FROM, TO)
const ROUTE_SEG = TRIP.state === "ready" && TRIP.trip.segmentIds.length > 1 ? TRIP.trip.segmentIds[1] : SEED.segments[0]?.id ?? ""
const DEAD = SEED.nodes.find((n) => SEED.segments.filter((s) => s.from === n.id || s.to === n.id).length === 1) ?? SEED.nodes[0]
const DEAD_SEG = SEED.segments.find((s) => s.from === DEAD?.id || s.to === DEAD?.id)?.id ?? ""
const OTHER = SEED.nodes.find((n) => n.id !== DEAD?.id)?.id ?? ""
const CAUSE_SEG = SEED.causes[0]?.segmentId ?? ROUTE_SEG
const ROAD_ID = SEED.roads[0]?.id ?? ""

/**
 * Gobierno › Red viaria: the plan, the road catalogue, the index, the connections, a segment, a node, the closure
 * review, the detour and the isolation. Each specimen is a real production component on synthetic data; the two
 * full views at the end are the page itself, wired to an in-memory container.
 */
export function GbRedChapter() {
  return (
    <>
      <Section id="gb-red-plano" kicker="Gobierno" title="Plano y leyenda" lead={<>Un plano esquemático: nodos, tramos y trazado en orden. La leyenda se lee por forma y texto, no solo por color.</>}>
        <Sample title="Plano con la ruta actual" code="<PlanoMap route=… /> · <RoadLegend />" app="gb" canvas col>
          <div className="relative h-[420px] w-full overflow-hidden" style={{ border: "1px solid var(--h)" }}>
            <PlanoMap
              net={SEED}
              idPrefix="gb-red-plano"
              label="Plano de muestra"
              selectedSegmentId={ROUTE_SEG}
              selectedNodeId={null}
              route={TRIP.state === "ready" ? TRIP.trip.segmentIds : []}
              alternative={[]}
              layers={{ inventory: true, incidents: false, works: false }}
              viewport={FIT}
              onViewport={() => undefined}
              onSelectSegment={() => undefined}
              onSelectNode={() => undefined}
            />
          </div>
          <RoadLegend />
        </Sample>
      </Section>

      <Section id="gb-red-carreteras" kicker="Gobierno" title="Selector de carretera" lead={<>Elegir una carretera realza todos sus tramos en el plano y resume sus totales.</>}>
        <Sample title="Carretera y realce" code="<SelectField /> · <PlanoMap roadHighlight />" app="gb" canvas col>
          <RoadHighlightSpecimen />
        </Sample>
      </Section>

      <Section id="gb-red-indice" kicker="Gobierno" title="Índice de destinos y tramos" lead={<>La lista equivale al plano: mismo orden, misma selección, pensada para teclado y lectores de pantalla.</>}>
        <Sample title="Índice" code="<PlanoIndex />" app="gb" canvas>
          <div className="w-full border border-solid" style={{ borderColor: "var(--h)", background: "var(--p)", height: 360, overflow: "hidden" }}>
            <PlanoIndex net={SEED} selectedSegmentId={ROUTE_SEG} selectedNodeId={null} onSelectSegment={() => undefined} onSelectNode={() => undefined} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-conexiones" kicker="Gobierno" title="Conexiones de un nodo" lead={<>Un nodo lista sus tramos con destino, longitud y estado. Un nodo oculto conserva su tránsito, pero no muestra su nombre.</>}>
        <Sample title="Nodo y conexiones" code="<NodeFile nodeId=… />" app="gb" canvas>
          <div className="w-full border border-solid p-5" style={{ borderColor: "var(--h)", background: "var(--p)" }}>
            <NodeFile net={SEED} nodeId={FROM} onSelectSegment={() => undefined} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-tramo" kicker="Gobierno" title="Tramo y causas" lead={<>La ficha de un tramo reúne su carretera, su longitud, su límite solicitado y cada causa que lo cierra, con su motivo y su autor.</>}>
        <Sample title="Tramo cerrado por varias causas" code="<SegmentFile segmentId=… />" app="gb" canvas>
          <div className="w-full border border-solid p-5" style={{ borderColor: "var(--h)", background: "var(--p)" }}>
            <SegmentFile net={SEED} segmentId={CAUSE_SEG} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-nodo" kicker="Gobierno" title="Nodo y destino anunciado" lead={<>Ocultar un nodo no lo borra: el tránsito y la geometría se conservan. El cambio se aplica al pulsarlo.</>}>
        <Sample title="Anunciar o ocultar" code="<NodeFile onSetAdvertised=… />" app="gb" canvas>
          <NodeSpecimen />
        </Sample>
      </Section>

      <Section id="gb-red-cierre" kicker="Gobierno" title="Cierre con revisión" lead={<>Cerrar o reabrir se confirma en un diálogo que nombra el tramo, sus extremos, el sentido, el motivo y la versión. El diálogo solo aparece al pedirlo.</>}>
        <Sample title="Revisión del cierre" code="<ClosureReview mode=close />" app="gb" canvas col>
          <ReviewSpecimen />
        </Sample>
      </Section>

      <Section id="gb-red-desvio" kicker="Gobierno" title="Desvío" lead={<>Ruta actual y ruta con el cierre, una junto a otra. La diferencia en bloques se dice con texto; la estimación no reemplaza al plano.</>}>
        <Sample title="Itinerario y alternativa" code="<RouteComparison />" app="gb" canvas>
          <div className="w-full">
            <RouteComparison net={SEED} current={TRIP} detour={planTrip(SEED, FROM, TO, { omitSegmentId: ROUTE_SEG })} detourLabel="Con el cierre (vista previa)" />
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-aislamiento" kicker="Gobierno" title="Sin ruta y aislamiento" lead={<>Si cerrar el tramo deja un extremo sin camino, la ficha lo dice y no ofrece itinerario.</>}>
        <Sample title="Extremo aislado" code="<RouteComparison detour=noRoute /> · isolatesOnClose" app="gb" canvas col>
          <div className="flex w-full flex-col gap-3">
            <RouteComparison net={SEED} current={planTrip(SEED, DEAD?.id ?? FROM, OTHER)} detour={planTrip(SEED, DEAD?.id ?? FROM, OTHER, { omitSegmentId: DEAD_SEG })} detourLabel="Con el cierre (vista previa)" />
            {DEAD && isolatesOnClose(SEED, SEED.roundabouts[0]?.id ?? "", DEAD_SEG) && <Why icon="warn">Sin este tramo, el extremo queda sin salida.</Why>}
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-vista-plano" kicker="Gobierno" title="Vista completa · Plano" lead={<>La pantalla del plano a 1480 px, con su cabecera y su área de trabajo. Cierra un tramo con revisión y el plano, la ruta y la leyenda se actualizan.</>}>
        <Sample title="Plano · 1480 px" code="<PlanoView /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <FullPlano />
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-vista-carreteras" kicker="Gobierno" title="Vista completa · Carreteras" lead={<>El catálogo de vías a 1480 px. Crear o editar una vía abre un formulario; la construcción física no se ofrece aquí.</>}>
        <Sample title="Carreteras · 1480 px" code="<CarreterasView /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <FullCarreteras />
          </div>
        </Sample>
      </Section>
    </>
  )
}

function RoadHighlightSpecimen() {
  const demo = useGbViaria()
  const [roadId, setRoadId] = React.useState(ROAD_ID)
  const road = demo.net.roads.find((r) => r.id === roadId)
  const totals = road ? roadTotals(demo.net, road.id, (id) => isClosed(demo.net, id, "ab") || isClosed(demo.net, id, "ba")) : null
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="max-w-[420px]">
        <SelectField label="Carretera" value={roadId} onChange={setRoadId} options={demo.net.roads.map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` }))} />
      </div>
      <div className="relative h-[340px] w-full overflow-hidden" style={{ border: "1px solid var(--h)" }}>
        <PlanoMap
          net={demo.net}
          idPrefix="gb-red-road"
          label="Plano con la carretera resaltada"
          selectedSegmentId={null}
          selectedNodeId={null}
          route={[]}
          alternative={[]}
          roadHighlight={roadId}
          layers={{ inventory: false, incidents: false, works: false }}
          viewport={FIT}
          onViewport={() => undefined}
          onSelectSegment={() => undefined}
          onSelectNode={() => undefined}
        />
      </div>
      {totals && (
        <p className="mut" style={{ margin: 0 }}>
          {totals.count} tramos · {totals.length} bq · {totals.closed} cerrados
        </p>
      )}
    </div>
  )
}

function NodeSpecimen() {
  const demo = useGbViaria()
  return (
    <div className="w-full border border-solid p-5" style={{ borderColor: "var(--h)", background: "var(--p)" }}>
      <NodeFile net={demo.net} nodeId={FROM} onSetAdvertised={(v) => demo.setAdvertised(FROM, v)} onSelectSegment={() => undefined} />
    </div>
  )
}

function ReviewSpecimen() {
  const demo = useGbViaria()
  const [open, setOpen] = React.useState(false)
  const [reason, setReason] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const seg = demo.net.segments.find((s) => s.id === ROUTE_SEG)
  const name = (id: string) => demo.net.nodes.find((n) => n.id === id)?.name ?? id
  return (
    <div className="relative flex min-h-[200px] w-full flex-col items-start gap-3">
      <Button tone="dan" onClick={() => setOpen(true)}>
        Cerrar tramo {seg ? `${name(seg.from)} – ${name(seg.to)}` : ""}
      </Button>
      {open && seg && (
        <ClosureReview
          mode="close"
          title={`${name(seg.from)} – ${name(seg.to)}`}
          ends={[name(seg.from), name(seg.to)]}
          directions="Ambos sentidos"
          scope="Tramo completo"
          version={demo.net.version}
          reason={reason}
          onReasonChange={setReason}
          remaining={[]}
          error={error}
          onCancel={() => setOpen(false)}
          onConfirm={() => {
            const e = demo.closeSegment(seg.id, "both", reason.trim())
            setError(e)
            if (!e) setOpen(false)
          }}
        />
      )}
    </div>
  )
}

/**
 * The 84 opens the plan on the open stretch Rotonda Sur – Villa Oeste, with the trip from Tulipán to Villa Oeste.
 * This is the sample's opening only (demo names); the live screen keeps `startPlano`, which opens a closure first.
 */
function sampleOpening(net: Network): PlanoState {
  const id = (name: string) => net.nodes.find((n) => n.name === name)?.id ?? null
  const sur = id("Rotonda Sur")
  const villa = id("Villa Oeste")
  const seg = net.segments.find((s) => (s.from === sur && s.to === villa) || (s.from === villa && s.to === sur))
  const start = startPlano(net)
  return { ...start, segmentId: seg?.id ?? start.segmentId, nodeId: null, origin: id("Tulipán") ?? start.origin, destination: villa ?? start.destination }
}

function FullPlano() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<PlanoState>(() => sampleOpening(demo.net))
  return (
    <div className="w-[1480px]" style={{ height: 892 }}>
      <GbFullFrame active="Plano" incidents={demo.net.issues.filter((i) => i.state !== "resolved").length}>
        <PlanoView
          net={demo.net}
          state={state}
          onChange={setState}
          idPrefix="gb-red-full-plano"
          onAssignRoad={(segmentId, roadId) => demo.assignRoad(segmentId, roadId)}
          onSetAdvertised={(nodeId, v) => demo.setAdvertised(nodeId, v)}
          onCloseChange={(r) => (r.mode === "close" ? demo.closeSegment(r.segmentId, r.direction, r.reason) : demo.reopenSegment(r.segmentId, r.reason))}
        />
      </GbFullFrame>
    </div>
  )
}

function FullCarreteras() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<CarreterasState>({ ...initialCarreterasState, roadId: ROAD_ID })
  return (
    <div className="w-[1480px]" style={{ height: 892 }}>
      <GbFullFrame active="Carreteras" incidents={demo.net.issues.filter((i) => i.state !== "resolved").length}>
        <CarreterasView net={demo.net} state={state} onChange={setState} idPrefix="gb-red-full-vias" onSaveRoad={(road) => demo.saveRoad(road)} />
      </GbFullFrame>
    </div>
  )
}
