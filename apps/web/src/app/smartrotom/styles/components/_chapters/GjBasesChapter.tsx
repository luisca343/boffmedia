"use client"

import { Sample, Section, Swatches } from "../showcase-shared"
import { GjBench } from "./gj-demo"

/** Garaje foundations: concrete, ink and one signal paint; two type voices; flat pieces with small corners. */
export function GjBasesChapter() {
  return (
    <>
      <Section
        id="gj-color"
        kicker="Garaje"
        title="Color"
        lead={
          <>
            Hormigón y tinta, con una sola pintura de señal: el minio. Marca la plaza, la sección abierta y la acción
            principal. El estado se lee también por su marca y su texto: el color nunca va solo.
          </>
        }
      >
        <Sample title="Paleta" code="bg-gj-paper · bg-gj-wall · bg-gj-ink · bg-gj-oxide" app="gj" canvas={false}>
          <Swatches
            tokens={[
              ["bg-gj-paper", "Papel"],
              ["bg-gj-wall", "Muro"],
              ["bg-gj-line", "Línea"],
              ["bg-gj-muted", "Texto secundario"],
              ["bg-gj-ink", "Tinta"],
              ["bg-gj-oxide", "Minio"],
              ["bg-gj-oxide-dk", "Minio, pulsado"],
              ["bg-gj-ok", "Localizado"],
              ["bg-gj-care", "Por confirmar"],
            ]}
          />
        </Sample>
      </Section>

      <Section id="gj-tipografia" kicker="Garaje" title="Tipografía" lead={<>Archivo en todo, en su corte ancho para los nombres. Saira Stencil One solo para lo que está pintado: el rótulo, el número de la plaza y la letra de cada hueco.</>}>
        <Sample title="Voces" code="font-gj · font-gj-paint" app="gj" canvas>
          <GjBench>
            <div className="flex w-full flex-col gap-3">
              <p className="font-gj-paint text-[4rem] leading-none text-gj-oxide">01</p>
              <p className="text-[2.25rem] font-extrabold leading-none [font-stretch:116%]">Luxon</p>
              <p>A 90 m · X 318 · Z -752</p>
            </div>
          </GjBench>
        </Sample>
      </Section>

      <Section id="gj-geometria" kicker="Garaje" title="Geometría" lead={<>Esquinas de 4 px y líneas finas. Solo hay sombra bajo lo que se apoya en la escena o en el mapa.</>}>
        <Sample title="Radio y elevación" code="rounded-[4px] · border-gj-line" app="gj" canvas>
          <div className="h-16 w-40 rounded-[4px] bg-gj-oxide" />
          <div className="h-16 w-40 rounded-[4px] border border-solid border-gj-line bg-gj-paper" />
          <div className="h-16 w-40 rounded-[4px] bg-gj-paper shadow-[0_8px_22px_-14px_rgba(20,28,30,.6)]" />
        </Sample>
      </Section>
    </>
  )
}
