"use client"

import * as React from "react"
import { MapCanvas } from "@/app/smartrotom/gps/_components/MapCanvas"
import { RoutePreview } from "@/app/smartrotom/gps/_components/RoutePreview"
import { DestinationsPanel } from "@/app/smartrotom/gps/_components/DestinationsPanel"
import { GpsBoard } from "@/app/smartrotom/gps/_components/GpsBoard"
import { GuidePanel } from "@/app/smartrotom/gps/_components/GuidePanel"
import { GpCompass, GpGarageLink } from "@/app/smartrotom/gps/_components/ui"
import { pathPoints } from "@/app/smartrotom/gps/_utils/projection"
import { Sample, Section } from "../showcase-shared"
import { GP_DEMO_DESTINATIONS, GP_DEMO_NODES, demoNetwork, demoRoute, type GpDemoState } from "./gp-demo"

const VIEWPORT = { width: 960, height: 540 }
const INSETS = { top: 24, right: 24, bottom: 150, left: 420 }

/** One plan with its panel and summary, for one network state of the fixture. */
function Plan({ state, to, label }: { state: GpDemoState; to: number; label: string }) {
  const network = demoNetwork(state)
  const route = demoRoute(state, GP_DEMO_NODES.sur, to)
  const origin = network.nodes[GP_DEMO_NODES.sur]
  const destination = network.nodes[to]
  const [query, setQuery] = React.useState("")
  const [selected, setSelected] = React.useState<string | null>(String(to))
  const endpoint = route ? pathPoints(route.path).at(-1) : undefined
  return (
    <div className="relative h-[540px] w-full overflow-hidden rounded-[22px] border-2 border-solid border-gp-ink">
      <MapCanvas
        viewport={VIEWPORT}
        insets={INSETS}
        links={network.links}
        nodes={network.visible}
        route={route?.path}
        origin={origin}
        destination={endpoint ? { x: endpoint.x, z: endpoint.z } : destination}
        label={label}
        labels={{ origin: "Sur", destination: "Destino", cut: "Vía cortada", closed: "Cerrada" }}
        destinationLabel={GP_DEMO_DESTINATIONS.find((d) => d.id === String(to))?.name}
      />
      <div className="absolute left-6 top-6 bottom-[170px]">
        <DestinationsPanel
          destinations={GP_DEMO_DESTINATIONS}
          selectedId={selected}
          onSelect={setSelected}
          query={query}
          onQueryChange={setQuery}
          id={`gp-plan-${state}`}
          className="flex h-full w-[374px] max-w-[calc(100vw-48px)] flex-col gap-4 rounded-[29px] bg-gp-paper p-6 text-gp-ink shadow-[0_18px_40px_-18px_rgb(24_55_74/0.55)]"
        />
      </div>
      <div className="absolute bottom-6 left-6 right-6">
        <RoutePreview
          destinationLabel={route ? "Mirador" : "Sin ruta"}
          distanceBlocks={route ? route.distance : null}
          seconds={route ? Math.ceil(route.distance / 1.2) : null}
          fromLabel="Sur"
          onStart={() => {}}
          onClose={() => {}}
        />
      </div>
    </div>
  )
}

/**
 * The whole GPS screen at 1440 x 762, the app's real height. Built from the production frame and
 * parts over the open network, with the route to the Mirador. The frame is fixed-width.
 */
function GpComposition() {
  const network = demoNetwork("abierta")
  const sur = GP_DEMO_NODES.sur
  const mirador = GP_DEMO_NODES.mirador
  const route = demoRoute("abierta", sur, mirador)
  const endpoint = route ? pathPoints(route.path).at(-1) : undefined
  const [query, setQuery] = React.useState("")
  const [selected, setSelected] = React.useState<string | null>(String(mirador))
  return (
    <div className="gp-app flex h-[762px] w-[1440px] max-w-none flex-col overflow-hidden bg-gp-paper font-gp text-gp-ink">
      <GpsBoard
        narrow={false}
        view="list"
        map={
          <MapCanvas
            viewport={{ width: 1440, height: 762 }}
            insets={{ top: 24, right: 96, bottom: 140, left: 422 }}
            links={network.links}
            nodes={network.visible}
            route={route?.path}
            origin={network.nodes[sur]}
            destination={endpoint ? { x: endpoint.x, z: endpoint.z } : network.nodes[mirador]}
            label="Plano de la red de ensayo con ruta al Mirador"
            labels={{ origin: "Tú", destination: "Destino", cut: "Vía cortada", closed: "Vía cerrada" }}
            destinationLabel="Mirador"
          />
        }
        panel={
          <DestinationsPanel
            destinations={GP_DEMO_DESTINATIONS}
            selectedId={selected}
            onSelect={setSelected}
            query={query}
            onQueryChange={setQuery}
            id="gp-composicion"
            footer={<GpGarageLink label="Mi garaje" onClick={() => {}} />}
          />
        }
        summary={
          <RoutePreview
            destinationLabel="Mirador"
            distanceBlocks={route ? route.distance : null}
            seconds={route ? Math.ceil(route.distance / 1.2) : null}
            fromLabel="Sur"
            onStart={() => {}}
            onClose={() => {}}
          />
        }
        compass={<GpCompass label="Norte" />}
      />
    </div>
  )
}

/** The itinerary: the open network, the cut link with its detour, and a destination with no route. */
export function GpItinerarioChapter() {
  return (
    <>
      <Section id="gp-completo" kicker="Itinerario" title="Pantalla completa" lead={<>GPS a 1440 × 762, la altura real de la app: panel, plano, ruta y resumen con la misma composición que en el juego.</>}>
        <Sample title="GPS · 1440 × 762" code="<GpsBoard /> + <DestinationsPanel /> + <RoutePreview />" app="gp" canvas={false} padded={false} col>
          <div className="w-full overflow-x-auto">
            <GpComposition />
          </div>
        </Sample>
      </Section>

      <Section id="gp-mapa" kicker="Itinerario" title="Red de ensayo" lead={<>Plano esquemático de la red de ensayo. Solo se dibuja lo que la red envía: sin terreno inventado.</>}>
        <Sample title="Red abierta" code="<MapCanvas /> + <DestinationsPanel /> + <RoutePreview />" app="gp" canvas={false} col>
          <div className="w-full">
            <Plan state="abierta" to={GP_DEMO_NODES.mirador} label="Plano de la red de ensayo con ruta al Mirador" />
          </div>
        </Sample>
      </Section>
      <Section id="gp-corte" kicker="Itinerario" title="Corte y desvío" lead={<>Un tramo cerrado se dibuja en gris, discontinuo. La ruta da un rodeo por el otro lado.</>}>
        <Sample title="Enlace cerrado" code="closed: [2]" app="gp" canvas={false} col>
          <div className="w-full">
            <Plan state="rc-cerrado" to={GP_DEMO_NODES.mirador} label="Plano con un enlace cerrado y la ruta por el desvío" />
          </div>
        </Sample>
      </Section>
      <Section id="gp-sinruta" kicker="Itinerario" title="Sin ruta" lead={<>Un tramo roto corta el camino. El resumen dice que no hay ruta y no ofrece iniciar nada.</>}>
        <Sample title="Destino sin ruta" code="broken: [2, 3]" app="gp" canvas={false} col>
          <div className="w-full">
            <Plan state="rc-roto-bd-roto" to={GP_DEMO_NODES.villa} label="Plano con tramos rotos y destino sin ruta" />
          </div>
        </Sample>
      </Section>
      <Section id="gp-guia" kicker="Itinerario" title="Ruta activa" lead={<>La guía en marcha: la distancia a la maniobra, la calzada y el botón de terminar.</>}>
        <Sample title="Guía" code="<GuidePanel guide={{ state: 'ready', maneuver: 'left' }} />" app="gp" canvas={false} col>
          <div className="w-full max-w-[420px]">
            <GuidePanel
              destinationLabel="Mirador"
              guide={{ state: "ready", maneuver: "left", distance: 314, road: "W-12", remaining: 1438 }}
              stopping={false}
              onStop={() => {}}
            />
          </div>
        </Sample>
      </Section>
    </>
  )
}
