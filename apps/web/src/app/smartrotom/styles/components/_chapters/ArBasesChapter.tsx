"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { MONO_LABEL, Sample, Section, Swatches } from "../showcase-shared"

const ROLES = [
  ["bg-ar-pri", "pri · pulsador"],
  ["bg-ar-acc", "acc · encendido"],
  ["bg-ar-ok", "ok · confirmado"],
  ["bg-ar-bad", "bad · error"],
  ["bg-ar-c0", "c0 · premio del día"],
  ["bg-ar-c1", "c1 · común"],
  ["bg-ar-c2", "c2 · poco común"],
  ["bg-ar-c3", "c3 · raro"],
  ["bg-ar-c4", "c4 · épico"],
  ["bg-ar-c5", "c5 · legendario"],
  ["bg-ar-bx1", "bx1 · caja roja"],
  ["bg-ar-bx2", "bx2 · caja verde"],
  ["bg-ar-bx3", "bx3 · caja azul"],
] as const

const ROOM = [
  ["bg-ar-bg", "bg · la sala"],
  ["bg-ar-bg-2", "bg-2 · madera"],
  ["bg-ar-bg-3", "bg-3 · mueble"],
  ["bg-ar-hover", "hover"],
  ["bg-ar-screen", "screen · pantalla"],
  ["bg-ar-tile", "tile · ficha crema"],
] as const

const INK = [
  ["bg-ar-ink", "ink · texto"],
  ["bg-ar-dim", "dim · cuerpo"],
  ["bg-ar-tile-sub", "tile-sub · sobre crema"],
] as const

export function ArBasesChapter() {
  return (
    <>
      <Section
        id="ar-color"
        kicker="Arcade"
        title="Color"
        lead="Una sala oscura iluminada por bombillas cálidas: madera, cromo, laca roja y fichas crema. No hay tema claro: el arcade es de una sola cara y no consulta el selector de temas de la plataforma. Los colores son roles —cada uno significa algo—."
      >
        <Sample
          title="Roles"
          code="ar-pri · ar-acc · ar-ok · ar-bad · ar-c0 … ar-c5 · ar-bx1 … ar-bx3"
          app="ar"
          canvas={false}
          note={
            <>
              El rojo laca (<code>ar-pri</code>) es el pulsador: la acción principal de la pantalla. El ámbar (<code>ar-acc</code>) es lo encendido y lo elegido. El verde es lo confirmado y el salmón, el error. <code>c0</code>–<code>c5</code> son las rarezas y <code>bx1</code>–<code>bx3</code>, los colores de las cajas. Todos aceptan opacidad: <code>bg-ar-acc/40</code>.
            </>
          }
        >
          <Swatches tokens={ROLES} />
        </Sample>

        <Sample
          title="Sala y tinta"
          code="ar-bg … ar-bg-3 · ar-screen · ar-tile · ar-ink · ar-dim"
          app="ar"
          canvas={false}
          note={
            <>
              La sala hace de lienzo (<code>ar-bg</code>), de mueble de la máquina (<code>ar-bg-3</code>) y de pantalla (<code>ar-screen</code>). La ficha crema (<code>ar-tile</code>) es donde se leen las cifras que importan; sobre ella, el texto es <code>ar-tile-sub</code>.
            </>
          }
        >
          <Swatches tokens={[...ROOM, ...INK]} />
        </Sample>

        <Sample
          title="Lienzo"
          code="ar-canvas"
          app="ar"
          note="Un degradado de madera oscura, de la sala a su segundo tono. Es el fondo de esta página de muestras; en la app lo pinta el layout, no las pantallas."
          padded={false}
        >
          <div className="h-[10rem] w-full" />
        </Sample>
      </Section>

      <Section
        id="ar-tipografia"
        kicker="Arcade"
        title="Tipografía"
        lead="Tres voces. Bungee es la tipografía de la marquesina: rótulo de feria, un solo grosor, así que sólo aparece en títulos y marcadores. Archivo lee. Chivo Mono cuenta."
      >
        <Sample title="Escala" code="font-ar-display · font-ar · font-ar-mono" app="ar" col>
          <div className="grid w-full gap-[1.125rem]">
            {[
              [
                "Marquesina / Bungee / 22–28px",
                <span key="a" className="font-ar-display text-[1.5rem] leading-tight text-ar-acc">
                  RETOS DE HOY
                </span>,
              ],
              [
                "Título / Bungee / 15–20px",
                <span key="b" className="font-ar-display text-[1rem] leading-relaxed text-ar-ink">
                  Gira Voltorb
                </span>,
              ],
              [
                "Rótulo / Bungee / 11px",
                <span key="c" className="font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-acc">
                  ▸ Premio del día
                </span>,
              ],
              [
                "Cuerpo / Archivo 400–700 / 14–15px",
                <span key="d" className="max-w-[52ch] font-ar text-[0.9375rem] leading-relaxed text-ar-dim">
                  Un premio por cada día que entras. Si faltas un día no pierdes nada: el siguiente te espera.
                </span>,
              ],
              [
                "Dato / Chivo Mono 400–700 / 12–14px",
                <span key="e" className="font-ar-mono text-[0.875rem] font-bold tabular-nums text-ar-acc">
                  CAMBIA EN 12h 24m
                </span>,
              ],
            ].map(([meta, node], i) => (
              <div
                key={i}
                className="grid grid-cols-1 items-baseline gap-2 border-b border-dashed border-white/[0.06] pb-4 last:border-b-0 last:pb-0 sm:grid-cols-[16.25rem_1fr] sm:gap-[1.375rem]"
              >
                <span className={cn(MONO_LABEL, "font-ar-mono text-ar-dim")}>{meta as React.ReactNode}</span>
                {node as React.ReactNode}
              </div>
            ))}
          </div>
        </Sample>

        <Sample
          title="Nunca engordes la marquesina"
          code="font-ar-display"
          app="ar"
          note={
            <>
              Bungee sólo tiene un peso (400). Pedirle <code>font-bold</code> hace que el navegador lo sintetice y el trazo se emborrona. Para dar énfasis, usa color —nunca grosor—.
            </>
          }
        >
          <span className="font-ar-display text-[0.875rem] text-ar-ink">Correcto</span>
          <span className="font-ar-display text-[0.875rem] text-ar-acc">Énfasis</span>
        </Sample>
      </Section>

      <Section
        id="ar-crt"
        kicker="Arcade"
        title="Capa CRT"
        lead="Lo que convierte un panel oscuro en una pantalla de recreativa. Son clases de efecto del plugin de Tailwind, no utilidades sueltas: cada una es un pseudo-elemento que Tailwind no sabe expresar."
      >
        <Sample
          title="Scanlines"
          code="ar-scanlines"
          app="ar"
          note={
            <>
              La intensidad de las líneas es un ajuste del jugador: Ajustes → Luces escribe <code>data-lights</code> en la raíz <code>.ar-app</code> («off» · «subtle» · «strong») y eso reescribe <code>--ar-scan</code>.
            </>
          }
          grid
        >
          <div className="ar-scanlines grid h-28 place-items-center rounded-xl border-2 border-ar-line bg-ar-screen font-ar-display text-[0.6875rem] text-ar-acc">
            SCANLINES
          </div>
        </Sample>

        <Sample
          title="Movimiento"
          code="animate-ar-blink · animate-ar-float · animate-ar-ring · animate-ar-pulse"
          app="ar"
          note={
            <>
              Todas las animaciones se apagan con <code>motion-reduce:animate-none</code> y, además,
              con el interruptor «Movimiento» de Ajustes, que pone{" "}
              <code>data-motion=&quot;off&quot;</code> en la raíz.
            </>
          }
        >
          <span className="font-ar-display text-[0.6875rem] text-ar-acc motion-reduce:animate-none animate-ar-blink">
            INSERT COIN ●
          </span>
          <span className="grid h-12 w-12 place-items-center rounded-lg border-2 border-ar-c4/50 bg-ar-c4/10 font-ar-display text-[1rem] text-ar-c4 motion-reduce:animate-none animate-ar-float">
            ◈
          </span>
          <span className="relative grid h-12 w-12 place-items-center rounded-lg border-2 border-ar-acc/50 bg-ar-acc/10 font-ar-display text-[1rem] text-ar-acc">
            ★
            <span
              aria-hidden
              className="pointer-events-none absolute -inset-0.5 rounded-[10px] border-2 border-ar-acc motion-reduce:animate-none animate-ar-ring"
            />
          </span>
          <span
            aria-hidden
            className="h-3 w-3 rounded-full bg-ar-ok shadow-[0_0_8px_rgb(var(--ar-ok))] motion-reduce:animate-none animate-ar-pulse"
          />
        </Sample>
      </Section>
    </>
  )
}
