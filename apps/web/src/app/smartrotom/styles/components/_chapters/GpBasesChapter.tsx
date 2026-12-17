"use client"

import { Sample, Section, Swatches } from "../showcase-shared"

/** GPS foundations: the paper, the route violet and the two map colours. */
export function GpBasesChapter() {
  return (
    <>
      <Section id="gp-color" kicker="GPS" title="Color" lead={<>Tinta azul petróleo sobre papel. La ruta es violeta con un contorno más oscuro. El agua y la vegetación solo aparecen en el mapa del juego, nunca en el plano.</>}>
        <Sample title="Paleta" code="bg-gp-ink · bg-gp-paper · bg-gp-route · bg-gp-water" app="gp" canvas={false}>
          <Swatches
            tokens={[
              ["bg-gp-ink", "Tinta"],
              ["bg-gp-paper", "Papel"],
              ["bg-gp-route", "Ruta"],
              ["bg-gp-route-dk", "Ruta, contorno"],
              ["bg-gp-water", "Agua"],
              ["bg-gp-green", "Vegetación"],
            ]}
          />
        </Sample>
      </Section>
      <Section id="gp-tipografia" kicker="GPS" title="Tipografía" lead={<>Archivo para los textos y IBM Plex Mono para distancias y referencias cortas.</>}>
        <Sample title="Voces" code="font-gp · font-gp-mono" app="gp" canvas>
          <div className="flex w-full flex-col gap-3">
            <p className="font-gp text-[1.125rem] font-semibold">Pueblo Tulipán</p>
            <p className="font-gp-mono text-[0.875rem]">Distancia 60 bloques</p>
          </div>
        </Sample>
      </Section>
      <Section id="gp-geometria" kicker="GPS" title="Geometría" lead={<>Panel con radio amplio, controles redondos de 52 px y botón principal de 56 px.</>}>
        <Sample title="Radios" code="rounded-[29px] · rounded-full" app="gp" canvas>
          <div className="h-16 w-56 rounded-[29px] bg-gp-paper shadow-[0_10px_30px_-12px_rgb(24_55_74/0.5)]" />
          <div className="h-[52px] w-[52px] rounded-full border-2 border-solid border-gp-ink bg-gp-paper" />
        </Sample>
      </Section>
    </>
  )
}
