"use client"

import { Sample, Section, Swatches } from "../showcase-shared"

/** Garaje foundations: the paper, the ink and the three signal colours, and the three type voices. */
export function GjBasesChapter() {
  return (
    <>
      <Section
        id="gj-color"
        kicker="Garaje"
        title="Color"
        lead={
          <>
            Tinta azul noche sobre papel crema. El amarillo es la acción, el coral marca lo que pide atención. El
            estado se lee también por icono y texto: el color nunca va solo.
          </>
        }
      >
        <Sample title="Paleta" code="bg-gj-ink · bg-gj-paper · bg-gj-yellow · bg-gj-coral" app="gj" canvas={false}>
          <Swatches
            tokens={[
              ["bg-gj-ink", "Azul noche"],
              ["bg-gj-paper", "Papel"],
              ["bg-gj-paper-2", "Papel, sombra"],
              ["bg-gj-yellow", "Acción"],
              ["bg-gj-coral", "Atención"],
              ["bg-gj-available", "Disponible"],
              ["bg-gj-last", "Último avistamiento"],
            ]}
          />
        </Sample>
      </Section>

      <Section
        id="gj-tipografia"
        kicker="Garaje"
        title="Tipografía"
        lead={<>Luckiest Guy solo para el letrero y el nombre del modelo. Archivo para el texto. IBM Plex Mono para cifras cortas.</>}
      >
        <Sample title="Voces" code="font-gj-display · font-gj · font-gj-mono" app="gj" canvas>
          <div className="flex w-full flex-col gap-3">
            <p className="font-gj-display text-[2.25rem] leading-none">Camaro</p>
            <p className="font-gj text-[1rem]">Localizado · Ubicación sin nombre</p>
            <p className="font-gj-mono text-[0.875rem]">X +120 · Z -48 · 38 bloques</p>
          </div>
        </Sample>
      </Section>

      <Section id="gj-geometria" kicker="Garaje" title="Geometría" lead={<>Esquinas redondeadas y sombra sólida desplazada, sin desenfoque.</>}>
        <Sample title="Radios y sombras" code="rounded-[14px] · rounded-[16px] · shadow-[4px_4px_0_0]" app="gj" canvas>
          <div className="h-16 w-40 rounded-[14px] border-2 border-solid border-gj-ink bg-gj-yellow shadow-[4px_4px_0_0_rgb(var(--gj-ink))]" />
          <div className="h-16 w-40 rounded-[16px] border-2 border-solid border-gj-ink bg-gj-paper shadow-[4px_4px_0_0_rgb(var(--gj-ink))]" />
        </Sample>
      </Section>
    </>
  )
}
