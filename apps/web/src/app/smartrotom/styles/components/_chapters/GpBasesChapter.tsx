"use client"

import { Maneuver, RoadShield } from "@/components/smartrotom/vial"
import { Sample, Section, Swatches } from "../showcase-shared"
import { GpBench } from "./gp-demo"

/** GPS foundations: the blue road sign, the letter of the roads and the plates that hang in the world. */
export function GpBasesChapter() {
  return (
    <>
      <Section id="gp-color" kicker="GPS" title="Color" lead={<>El azul de los paneles de carretera, con su filete blanco, sobre hojas blancas. De noche cambian la hoja y el mapa; las señales siguen siendo las mismas.</>}>
        <Sample title="Paleta" code="bg-gp-route · bg-gp-paper · bg-gp-ink" app="gp" canvas={false}>
          <Swatches
            tokens={[
              ["bg-gp-route", "Señal y ruta"],
              ["bg-gp-route-dk", "Señal, pulsada"],
              ["bg-gp-paper", "Hoja"],
              ["bg-gp-soft", "Fila señalada"],
              ["bg-gp-line", "Línea"],
              ["bg-gp-muted", "Texto secundario"],
              ["bg-gp-ink", "Tinta"],
            ]}
          />
        </Sample>
      </Section>
      <Section id="gp-tipografia" kicker="GPS" title="Tipografía" lead={<>Overpass, la letra de las carreteras, en toda la app. Las distancias van en metros y kilómetros, como en los paneles del juego.</>}>
        <Sample title="Voces" code="font-gp" app="gp" canvas>
          <div className="flex w-full flex-col gap-3">
            <p className="text-[4.25rem] font-extrabold leading-none">1,1 km</p>
            <p className="text-[1.625rem] font-bold leading-tight">Rotonda, 2.ª salida</p>
            <p>hacia Doku</p>
          </div>
        </Sample>
      </Section>
      <Section id="gp-geometria" kicker="GPS" title="Señales" lead={<>Placas de vía y maniobras son piezas del kit vial: iguales en Garaje, GPS y Red viaria. La rotonda se dibuja con sus brazos reales.</>}>
        <Sample title="Placas" code='<RoadShield code="W-1" />' app="gp" canvas>
          <RoadShield code="W-1" />
          <RoadShield code="N-25" />
          <RoadShield code="R-41" />
          <RoadShield code="S-2" />
        </Sample>
        <Sample title="Maniobras" code="<Maneuver kind arms />" app="gp" canvas>
          <GpBench className="flex flex-wrap gap-6 text-gp-route">
            {(["straight", "left", "right", "turnAround", "arrive", "walk"] as const).map((kind) => (
              <span key={kind} className="h-14 w-14">
                <Maneuver kind={kind} />
              </span>
            ))}
            <span className="h-14 w-14">
              <Maneuver kind="roundabout" arms={{ entry: Math.PI / 2, exit: -Math.PI / 2, others: [0.2, Math.PI - 0.5] }} />
            </span>
          </GpBench>
        </Sample>
      </Section>
    </>
  )
}
