"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { MONO_LABEL, Sample, Section, Swatches } from "../showcase-shared"
import { Button, FilterChip } from "../../../pokedex/_components/ui"
import { accentStyle, resolveAccent } from "../../../pokedex/_utils/typeAccent"

const ACCENT_TYPES = ["fire", "water", "grass", "electric", "ghost", "dark"] as const

const PRIMARY = [
  ["bg-pk-primary-50", "50"],
  ["bg-pk-primary-100", "100"],
  ["bg-pk-primary-200", "200"],
  ["bg-pk-primary-300", "300"],
  ["bg-pk-primary-400", "400"],
  ["bg-pk-primary-500", "500"],
  ["bg-pk-primary-600", "600"],
  ["bg-pk-primary-700", "700"],
  ["bg-pk-primary-800", "800"],
  ["bg-pk-primary-900", "900"],
] as const

const SECONDARY = [
  ["bg-pk-secondary-300", "Cian 300"],
  ["bg-pk-secondary-400", "Cian 400"],
  ["bg-pk-secondary-500", "Cian 500"],
  ["bg-pk-secondary-600", "Cian 600"],
  ["bg-pk-secondary-700", "Cian 700"],
  ["bg-pk-secondary-900", "Cian 900"],
  ["bg-pk-accent-300", "Púrpura 300"],
  ["bg-pk-accent-400", "Púrpura 400"],
  ["bg-pk-accent-500", "Púrpura 500"],
  ["bg-pk-accent-600", "Púrpura 600"],
  ["bg-pk-accent-900", "Púrpura 900"],
  ["bg-pk-highlight-400", "Lima 400"],
  ["bg-pk-highlight-500", "Lima 500"],
] as const

const SURFACE = [
  ["bg-pk-surface-950", "950 · lienzo"],
  ["bg-pk-surface-900", "900 · fondo"],
  ["bg-pk-surface-800", "800 · panel"],
  ["bg-pk-surface-700", "700 · borde"],
  ["bg-pk-surface-600", "600"],
  ["bg-pk-surface-500", "500 · sutil"],
  ["bg-pk-surface-400", "400 · atenuado"],
  ["bg-pk-surface-300", "300"],
  ["bg-pk-surface-200", "200"],
  ["bg-pk-surface-100", "100 · texto"],
  ["bg-pk-surface-50", "50 · titular"],
] as const

const STATE = [
  ["bg-pk-success", "Éxito"],
  ["bg-pk-warning", "Aviso"],
  ["bg-pk-error", "Error"],
  ["bg-pk-shiny", "Variocolor"],
] as const

export function PkBasesChapter() {
  return (
    <>
      <Section
        id="pk-color"
        kicker="Pokédex"
        title="Color"
        lead="Sistema oscuro y sólo oscuro: no hay tema claro. Una rampa de superficie fría de 950 a 50 que hace de lienzo, panel y texto a la vez, y tres tonos de señal —naranja primario, cian secundario y púrpura de acento— que se reservan para lo que hay que mirar. Los colores de tipo de Pokémon no viven aquí: son datos."
      >
        <Sample
          title="Superficie"
          code="pk-surface-950 … 50"
          app="pk"
          note="La misma rampa hace de fondo (950–800) y de tinta (500–50). Las líneas y bordes de la Pokédex no tienen tokens propios: son blanco al 5–8 % sobre la superficie." canvas={false}>
          <Swatches tokens={SURFACE} />
        </Sample>

        <Sample
          title="Primario · naranja"
          code="pk-primary-50 … 900"
          app="pk"
          note="El naranja de marca. Es el acento por defecto de la Pokédex, y el que se ve cuando no hay ningún Pokémon delante. Los degradados bajan del 400 al 700." canvas={false}>
          <Swatches tokens={PRIMARY} />
        </Sample>

        <Sample
          title="Secundario, acento y realce"
          code="pk-secondary · pk-accent · pk-highlight"
          app="pk"
          note="Cian para lo informativo, púrpura para lo raro o legendario, lima para el realce numérico. Son las mismas tintas que usan las rampas de estadísticas." canvas={false}>
          <Swatches tokens={SECONDARY} />
        </Sample>

        <Sample title="Estado" code="pk-success · pk-warning · pk-error" app="pk" canvas={false}>
          <Swatches tokens={STATE} />
        </Sample>

        <Sample
          title="Variocolor"
          code="text-pk-shiny · bg-pk-shiny"
          app="pk"
          note="El rosa de los destellos variocolor (#f0abfc). Va como token, no como valor suelto: sobre el panel 900 pasa 10,5:1 como texto."
        >
          <span className="font-pk-mono text-[0.75rem] uppercase tracking-[0.12em] text-pk-shiny">Variocolor · ★</span>
        </Sample>

        <Sample
          title="Acento según el tipo"
          code="--pk-accent · --pk-accent-fill · --pk-on-accent"
          app="pk"
          col
          note="En una ficha de Pokémon el naranja cede el sitio al color de su tipo: botones, selecciones y subrayados lo siguen. La tinta del botón se elige sola para que la etiqueta pase 4,5:1 sobre cualquier tipo, y el acento de contornos y selecciones se aclara hasta 3:1 sobre el panel, así que Siniestro y Fantasma no se pierden."
        >
          <div className="flex flex-wrap gap-4">
            {ACCENT_TYPES.map((type) => (
              <div key={type} className="flex flex-col gap-2" style={accentStyle(resolveAccent([type]))}>
                <Button variant="accent">Acción</Button>
                <Button variant="soft">Selección</Button>
                <FilterChip pressed>Filtro</FilterChip>
              </div>
            ))}
          </div>
        </Sample>
      </Section>

      <Section
        id="pk-tipografia"
        kicker="Pokédex"
        title="Tipografía"
        lead="Tres voces: Orbitron para todo lo que grita (titulares, chips de tipo, cifras), Inter para leer, IBM Plex Mono para lo operativo —números de dex, etiquetas de sección, datos—."
      >
        <Sample title="Escala" code="font-pk-display · font-pk · font-pk-mono" app="pk" col>
          <div className="grid w-full gap-[1.125rem]">
            {[
              ["Display / Orbitron 700 / 28–40px", <span key="a" className="font-pk-display text-[2rem] font-bold tracking-tight text-pk-surface-50">Pokédex Nacional</span>],
              ["Titular / Orbitron 700 / 20–28px", <span key="b" className="font-pk-display text-[1.375rem] font-bold tracking-tight text-pk-surface-50">Charizard</span>],
              ["Cuerpo / Inter 400 / 13–15px", <span key="c" className="max-w-[52ch] text-[0.84375rem] leading-[1.55] text-pk-surface-400">Escupe un fuego tan caliente que funde las rocas. Puede causar incendios forestales sin querer.</span>],
              ["Dato / Plex Mono 400–500 / 11–13px", <span key="d" className="font-pk-mono text-[0.75rem] uppercase tracking-[0.12em] text-pk-surface-500">Nº 006 · Región Kanto</span>],
              ["Cifra / Orbitron 700 tabular", <span key="e" className="font-pk-display text-2xl font-bold tabular-nums text-pk-surface-50">534</span>],
            ].map(([meta, node], i) => (
              <div
                key={i}
                className="grid grid-cols-1 items-baseline gap-2 border-b border-dashed border-white/[0.06] pb-4 last:border-b-0 last:pb-0 sm:grid-cols-[15rem_1fr] sm:gap-[1.375rem]"
              >
                <span className={cn(MONO_LABEL, "font-pk-mono text-pk-surface-500")}>{meta as React.ReactNode}</span>
                {node as React.ReactNode}
              </div>
            ))}
          </div>
        </Sample>

        <Sample
          title="Etiqueta de sección"
          code="font-pk-mono · uppercase · tracking-[0.12em]"
          app="pk"
          note="El «eyebrow» de la Pokédex: mono, versalita, muy espaciado y en gris atenuado. Aparece en las cabeceras de pantalla, en las de sección y en las fichas."
        >
          <span className="font-pk-mono text-[0.6875rem] uppercase tracking-[0.12em] text-pk-surface-500">Base de datos</span>
          <span className="font-pk-mono text-[0.6875rem] uppercase tracking-[0.12em] text-pk-surface-500">Movimiento</span>
          <span className="font-pk-mono text-[0.6875rem] uppercase tracking-[0.12em] text-pk-primary-300">Apariciones</span>
        </Sample>
      </Section>
    </>
  )
}
