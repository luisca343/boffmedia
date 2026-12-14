"use client"

import * as React from "react"
import { Button, Pill } from "@/app/smartrotom/rooker/_components/ui"
import { cn } from "@/lib/utils"
import { INKS, INK_IDS, type RookerInk } from "@/app/smartrotom/rooker/_utils/display"
import { Sample, Section, Swatches } from "../showcase-shared"

/**
 * Rooker's foundations. The one thing worth reading twice is the canvas story: three,
 * not two, and the third is not a theme.
 */
const ACCENT_LABEL: Record<RookerInk, string> = {
  amarillo: "Amarillo",
  azul: "Azul",
  menta: "Menta",
  rosa: "Rosa",
  naranja: "Naranja",
}

/** "#rrggbb" as the "r g b" triplet the `--rk-accent` variables hold. */
const trip = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

/** The four canvases: two styles by two modes. */
const CANVASES = [
  { style: "plumaje", theme: "dark", title: "Plumaje · oscuro (por defecto)" },
  { style: "plumaje", theme: "light", title: "Plumaje · claro" },
  { style: "clasico", theme: "dark", title: "Clásico · oscuro" },
  { style: "clasico", theme: "light", title: "Clásico · claro" },
] as const

export function RkBasesChapter() {
  const [accent, setAccent] = React.useState<RookerInk>("azul")

  return (
    <>
      <Section
        id="rk-color"
        kicker="Rooker"
        title="Color y lienzos"
        lead={
          <>
            Cuatro lienzos: dos estilos, <strong>Plumaje</strong> y <strong>Clásico</strong>, cada uno
            en <code>light</code> y <code>dark</code>. El selector de la plataforma decide claro u
            oscuro; el lector solo elige el estilo en Pantalla. Los atributos viajan en la raíz:{" "}
            <code>data-style</code>, <code>data-theme</code>, <code>data-ink</code> y{" "}
            <code>data-density</code>, y cada token se resuelve con un selector estático.
          </>
        }
      >
        {CANVASES.map(({ style, theme, title }) => (
          <Sample
            key={`${style}-${theme}`}
            title={title}
            code={`.rk-app[data-style="${style}"][data-theme="${theme}"]`}
            app="rk"
            canvas={false}
          >
            <div
              className="rk-app w-full rounded-xl [container-type:normal]"
              data-style={style}
              data-theme={theme}
            >
              <Swatches
                tokens={[
                  ["bg-rk-bg", "Lienzo"],
                  ["bg-rk-card", "Tarjeta"],
                  ["bg-rk-elevated", "Elevado"],
                  ["bg-rk-panel", "Panel"],
                  ["bg-rk-line", "Filete"],
                  ["bg-rk-line-strong", "Filete fuerte"],
                ]}
              />
            </div>
          </Sample>
        ))}

        <Sample
          title="Colores de acción · constantes"
          code="--rk-heart · --rk-rt · --rk-live"
          app="rk"
          note="Estos siete no siguen al acento ni cambian con el lienzo, y ésa es toda la regla: un Retrino es verde y un me gusta es rosa. Recolorearlos con el acento destruiría el significado que el lector ya trae aprendido de otra red."
        >
          <Swatches
            tokens={[
              ["bg-rk-heart", "Me gusta"],
              ["bg-rk-ball", "¡Captura!"],
              ["bg-rk-choque", "Choque"],
              ["bg-rk-shiny", "Shiny"],
              ["bg-rk-fuego", "Fueguito"],
              ["bg-rk-rt", "Retrino"],
              ["bg-rk-live", "En vivo"],
            ]}
          />
        </Sample>
      </Section>

      <Section
        id="rk-acento"
        kicker="Rooker"
        title="Acento"
        lead={
          <>
            Cinco tintas, elegidas por el lector en Pantalla. <code>--rk-accent</code> es un
            triplete RGB en tiempo de ejecución, así que toda superficie de marca se deriva de él
            por el canal alfa de Tailwind (<code>bg-rk-accent/12</code>): cambias una variable y se
            repinta la línea de tiempo entera. <code>--rk-accent-fg</code> viaja con él y es la misma tinta oscura
            en las cinco tintas, de modo que cualquier etiqueta sobre el acento supera 4,5:1. Cuando
            el acento va como texto se usa
            <code> text-rk-accent-ink</code>, una variante derivada por lienzo.
          </>
        }
      >
        <Sample
          title="Las cinco"
          code='style={{ "--rk-accent": "29 155 240" }}'
          app="rk"
          note="El botón, el enlace, la pestaña activa y el anillo de foco salen del mismo color. Pulsa un círculo para verlo repintar la muestra."
        >
          <div
            className="rk-app w-full rounded-xl border border-rk-line bg-rk-bg p-4 [container-type:normal]"
            style={
              {
                "--rk-accent": trip(INKS[accent].hex),
                "--rk-accent-fg": trip(INKS[accent].fg),
              } as React.CSSProperties
            }
          >
            <div className="flex flex-wrap gap-2.5">
              {INK_IDS.map((key) => (
                <button
                  key={key}
                  onClick={() => setAccent(key)}
                  aria-label={ACCENT_LABEL[key]}
                  aria-pressed={accent === key}
                  style={{ background: INKS[key].hex }}
                  className={cn(
                    "h-9 w-9 rounded-full transition-transform hover:scale-110",
                    accent === key && "ring-2 ring-rk-fg ring-offset-2 ring-offset-rk-bg",
                  )}
                />
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button variant="accent">Trinar</Button>
              <span className="text-[0.875rem] text-rk-accent-ink">#NidoCup</span>
              <Pill variant="accent">Acento suave</Pill>
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="rk-tipografia"
        kicker="Rooker"
        title="Tipografía"
        lead={
          <>
            Plumaje usa <strong>Gabarito</strong> para los títulos y <strong>Instrument Sans</strong>{" "}
            para el texto (ambas auto-alojadas); Clásico usa la fuente del sistema del lector, como la
            red que imita. La hoja trae <code>--rk-font</code> y <code>--rk-font-display</code>, y
            cada estilo las rellena.
          </>
        }
      >
        <Sample title="Las dos caras" code="font-rk-display · font-rk" app="rk">
          <div className="space-y-4">
            <div>
              <div className="mb-1 font-mono text-[0.6875rem] uppercase tracking-widest text-rk-fg-subtle">
                Título · Gabarito (Plumaje)
              </div>
              <p className="font-rk-display text-[1.375rem] font-extrabold text-rk-fg">
                Después de 4.200 encuentros. Por fin.
              </p>
            </div>
            <div>
              <div className="mb-1 font-mono text-[0.6875rem] uppercase tracking-widest text-rk-fg-subtle">
                Texto · Instrument Sans (Plumaje)
              </div>
              <p className="font-rk text-[1.1875rem] text-rk-fg">DESPUÉS DE 4.200 ENCUENTROS. POR FIN.</p>
            </div>
          </div>
        </Sample>

        <Sample
          title="Escala"
          code="15px cuerpo · 18px detalle · 20px nav"
          app="rk"
          note="El cuerpo de un trino baja a 14px en densidad compacta; el trino abierto sube a 18px. Es el mismo texto en dos rangos, no dos estilos."
        >
          <div className="space-y-2">
            <p className="text-[1.25rem] font-extrabold text-rk-fg">20 · navegación activa</p>
            <p className="text-[1.125rem] text-rk-fg">18 · el trino abierto</p>
            <p className="text-[0.9375rem] text-rk-fg">15 · el trino en la línea de tiempo</p>
            <p className="text-[0.875rem] text-rk-fg-muted">14 · compacto</p>
            <p className="text-[0.8125rem] text-rk-fg-subtle">13 · contadores y sellos de tiempo</p>
          </div>
        </Sample>
      </Section>

      <Section
        id="rk-geometria"
        kicker="Rooker"
        title="Geometría"
        lead={
          <>
            La forma depende del rol y del estilo: <code>rounded-rk</code> es el control (11px en
            Plumaje, píldora en Clásico), <code>rounded-rk-card</code> el contenedor y{" "}
            <code>rounded-rk-head</code> la cabeza del avatar (cuadrada en Plumaje, círculo en
            Clásico). <code>rk-sm</code>, <code>rk-md</code> y <code>rk-pill</code> son fijos.
          </>
        }
      >
        <Sample title="Radios" code="rounded-rk · rounded-rk-card · rounded-rk-head" app="rk">
          <div className="flex flex-wrap items-end gap-4">
            <div className="grid h-20 w-28 place-items-center rounded-rk border border-rk-line bg-rk-card text-[0.75rem] text-rk-fg-muted">
              rk · control
            </div>
            <div className="grid h-20 w-28 place-items-center rounded-rk-card border border-rk-line bg-rk-card text-[0.75rem] text-rk-fg-muted">
              rk-card
            </div>
            <div className="grid h-20 w-20 place-items-center rounded-rk-head border border-rk-line bg-rk-card text-[0.75rem] text-rk-fg-muted">
              rk-head
            </div>
            <div className="grid h-10 w-32 place-items-center rounded-rk-pill bg-rk-accent text-[0.8125rem] font-bold text-rk-accent-fg">
              rk-pill
            </div>
            <div className="grid h-8 w-16 place-items-center rounded-rk-sm border border-rk-line bg-rk-card text-[0.6875rem] text-rk-fg-muted">
              rk-sm
            </div>
          </div>
        </Sample>
      </Section>
    </>
  )
}
