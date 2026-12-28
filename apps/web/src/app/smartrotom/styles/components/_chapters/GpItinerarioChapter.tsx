"use client"

import * as React from "react"
import { GpsView } from "@/app/smartrotom/gps/_components/GpsView"
import type { GpsState } from "@/app/smartrotom/gps/_hooks/useGps"
import { Sample, Section } from "../showcase-shared"
import { GP_CUT, GP_GUIDE, GP_ROUTE, GP_SESSION, gpTrip } from "./gp-demo"

/** The production view over the demo network, at a fixed size. The map moves and the day or night switch works. */
function Screen({ gps, width, height, dark = false }: { gps: GpsState; width: number; height: number; dark?: boolean }) {
  const [night, setNight] = React.useState(dark)
  return (
    <div className="w-full overflow-x-auto">
      <div className="gp-app flex max-w-none flex-col" style={{ width, height }}>
        <GpsView gps={gps} night={night} onNightChange={setNight} onGarage={() => {}} />
      </div>
    </div>
  )
}

/** The whole app in its real sizes: choosing, the way there, driving, and no way there. */
export function GpItinerarioChapter() {
  return (
    <>
      <Section id="gp-destinos" kicker="Itinerario" title="Elegir destino" lead={<>La hoja flota sobre el mapa. A 1440 × 762, la altura real de la app. Sin el mundo de Teras debajo, el mapa dibuja solo las carreteras.</>}>
        <Sample title="Destinos · 1440 × 762" code="<GpsView />" app="gp" canvas={false} padded={false} col>
          <Screen gps={GP_SESSION} width={1440} height={762} />
        </Sample>
      </Section>
      <Section id="gp-ruta" kicker="Itinerario" title="Ruta calculada" lead={<>Los pasos salen del mismo cálculo que el cartel del juego: mismas maniobras y mismo número de salida.</>}>
        <Sample title="Ruta · 1440 × 762" code="<RouteSheet preview steps />" app="gp" canvas={false} padded={false} col>
          <Screen gps={GP_ROUTE} width={1440} height={762} />
        </Sample>
      </Section>
      <Section id="gp-marcha" kicker="Itinerario" title="En marcha" lead={<>La ventana del juego, de noche, y la columna del móvil.</>}>
        <Sample title="En el juego · 854 × 432" code="@container gp (max-height: 560px)" app="gp" canvas={false} padded={false} col>
          <Screen gps={gpTrip(GP_GUIDE)} width={854} height={432} dark />
        </Sample>
        <Sample title="Móvil · 390 × 796" code="@container gp (max-width: 720px)" app="gp" canvas={false} padded={false} col>
          <Screen gps={gpTrip(GP_GUIDE)} width={390} height={796} />
        </Sample>
      </Section>
      <Section id="gp-sinruta" kicker="Itinerario" title="Sin camino" lead={<>Un corte sin desvío se dice en la hoja y no ofrece iniciar nada.</>}>
        <Sample title="Destino sin ruta" code='previewError="unreachable"' app="gp" canvas={false} padded={false} col>
          <Screen gps={GP_CUT} width={854} height={432} />
        </Sample>
      </Section>
    </>
  )
}
