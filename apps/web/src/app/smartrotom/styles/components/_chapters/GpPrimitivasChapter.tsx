"use client"

import * as React from "react"
import { DestinationsSheet } from "@/app/smartrotom/gps/_components/DestinationsSheet"
import { GuideSign } from "@/app/smartrotom/gps/_components/GuideSign"
import { TripBar } from "@/app/smartrotom/gps/_components/TripBar"
import { GpButton, GpIcon } from "@/app/smartrotom/gps/_components/ui"
import { guideLine } from "@/app/smartrotom/gps/_utils/guide"
import { RoadShield, toPlan } from "@/components/smartrotom/vial"
import { JobGap, Sample, Section } from "../showcase-shared"
import { GP_DESTINATIONS, GP_GUIDE, GP_STEPS, GP_VIEW, GpBench } from "./gp-demo"

const PLAN = toPlan(GP_VIEW)

/** A sheet or a sign on its own: in the app they are laid over the map, here they need a box to lie in. */
function Box({ height, children }: { height: number; children: React.ReactNode }) {
  return (
    <div className="flex w-full" style={{ height }}>
      <div className="gp-root">{children}</div>
    </div>
  )
}

/** The GPS primitives in the canonical job order. */
export function GpPrimitivasChapter() {
  const [query, setQuery] = React.useState("")
  const [empty, setEmpty] = React.useState("Kanto")
  const [starting, setStarting] = React.useState(false)
  const sheet = { destinations: GP_DESTINATIONS, plan: PLAN, onChoose: () => {}, onGarage: () => {} }

  return (
    <>
      <Section id="gp-botones" kicker="Primitivas" title="Botones" lead={<>La acción principal es una señal pequeña, y hay una a la vez. Terminar o salir va con borde.</>}>
        <Sample job="variantes" title="Variantes" code='<GpButton tone="accent|outline" />' app="gp" canvas>
          <GpBench className="flex flex-wrap gap-3">
            <GpButton>
              <GpIcon name="start" solid />
              Iniciar ruta
            </GpButton>
            <GpButton tone="outline">Terminar</GpButton>
          </GpBench>
        </Sample>
        <Sample job="tamanos" title="Tamaños" code="54 px · 42 px en la ventana del juego · wide" app="gp" canvas col>
          <GpBench className="grid w-full max-w-[392px] justify-items-start gap-3">
            <GpButton>A su medida</GpButton>
            <GpButton wide>Todo el ancho</GpButton>
          </GpBench>
        </Sample>
        <Sample job="estados" title="Estados" code="disabled · foco visible" app="gp" canvas>
          <GpBench className="flex flex-wrap gap-3">
            <GpButton disabled>Iniciar ruta</GpButton>
            <GpButton tone="outline" disabled>
              Terminar
            </GpButton>
          </GpBench>
        </Sample>
        <Sample job="cargando" title="Cargando" code="loading · aria-busy · sin doble envío" app="gp" canvas>
          <GpBench>
            <GpButton
              loading={starting}
              onClick={() => {
                setStarting(true)
                window.setTimeout(() => setStarting(false), 1200)
              }}
            >
              {starting ? "Iniciando…" : "Iniciar ruta"}
            </GpButton>
          </GpBench>
        </Sample>
      </Section>

      <Section id="gp-campos" kicker="Primitivas" title="Campos y selección" lead={<>El buscador no distingue tildes ni mayúsculas. Elegir un destino abre su ruta.</>}>
        <Sample job="campos" title="Buscador con texto" code="<DestinationsSheet query />" app="gp" canvas={false} padded={false} col>
          <Box height={320}>
            <DestinationsSheet {...sheet} query={empty} onQueryChange={setEmpty} />
          </Box>
        </Sample>
        <Sample job="seleccion" title="Destinos por cercanía" code="<DestinationsSheet destinations />" app="gp" canvas={false} padded={false} col>
          <Box height={520}>
            <DestinationsSheet {...sheet} query={query} onQueryChange={setQuery} />
          </Box>
        </Sample>
      </Section>

      <Section id="gp-etiquetas" kicker="Primitivas" title="Etiquetas y paneles" lead={<>La placa de una vía es la misma que cuelga en el mundo. El cartel dice la distancia, la orden y la vía.</>}>
        <Sample job="etiquetas" title="Placas de vía" code="<RoadShield code />" app="gp" canvas>
          <RoadShield code="W-1" />
          <RoadShield code="N-25" />
          <RoadShield code="R-41" />
        </Sample>
        <Sample job="paneles" title="Cartel y barra de la ruta" code="<GuideSign line then /> · <TripBar />" app="gp" canvas={false} padded={false} col>
          <Box height={420}>
            <GuideSign line={guideLine(GP_GUIDE)} name="Mirador" arms={GP_STEPS?.[1]?.arms} then={GP_STEPS?.[2] ? { ...GP_STEPS[2], gap: 2013 } : null} />
            <TripBar name="Mirador" remaining={2300} stopping={false} onStop={() => {}} />
          </Box>
        </Sample>
      </Section>

      <Section id="gp-dialogo" kicker="Primitivas" title="Diálogo y avisos" lead={<>Una ruta nueva sustituye a la anterior sin preguntar. Lo que va mal cambia el cartel entero, no solo su color.</>}>
        <JobGap app="gp" job="dialogo" />
        <Sample job="avisos" title="Fuera de la calzada" code='<GuideSign line={{ kind: "trouble" }} />' app="gp" canvas={false} padded={false} col>
          <Box height={180}>
            <GuideSign line={{ kind: "trouble", state: "offRoad" }} name="Mirador" wayBack="Vuelve a la N-25, a 80 m al noreste" />
          </Box>
        </Sample>
      </Section>

      <Section id="gp-estados" kicker="Primitivas" title="Progreso, carga y vacío" lead={<>Sin porcentaje: la búsqueda y el cálculo son carga indeterminada.</>}>
        <JobGap app="gp" job="progreso" />
        <Sample job="vacio" title="Red pendiente y sin posición" code="loading · notice" app="gp" canvas={false} padded={false} col>
          <Box height={260}>
            <DestinationsSheet {...sheet} destinations={[]} loading notice="No podemos leer tu posición, así que faltan las distancias." query="" onQueryChange={() => {}} />
          </Box>
        </Sample>
      </Section>
    </>
  )
}
