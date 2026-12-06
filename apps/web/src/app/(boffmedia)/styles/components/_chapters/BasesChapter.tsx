"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { DISPLAY, DISPLAY_EM, HEAD4, MONO_LABEL, Sample, Section } from "../showcase-shared"
import { Badge, Button, Chip, IconButton, Input, SCALE_KEYS, TONES } from "@boffmedia/ui"
import { StatusChip } from "@/components/boffmedia/ui/events"
import { GEOMETRY_CLASS, GEOMETRY_LADDER, GEOMETRY_ROLES, type GeometryFamily } from "./geometry-ladder"

export function BasesChapter() {

  return (
    <>
            <Section id="color" foundation kicker="Bases" title="Color" lead="Grafito profundo con paneles de acero y un único acento: el naranja Boffmedia. Los tonos semánticos se reservan para estado, nunca para decorar.">
              <Sample title="Paleta" code="tokens.css">
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 w-full">
                  {(
                    [
                      ["--bg", "Fondo"],
                      ["--panel", "Panel"],
                      ["--line", "Línea"],
                      ["--text", "Texto"],
                      ["--muted", "Atenuado"],
                      ["--accent", "Naranja"],
                      ["--ok", "OK"],
                      ["--warn", "Aviso"],
                      ["--bad", "Error"],
                      ["--info", "Info"],
                    ] as const
                  ).map(([v, n]) => (
                    <div key={v} className="border border-solid border-line">
                      <i className="block h-16" style={{ background: `var(${v})` }} />
                      <div className="py-[0.5625rem] px-[0.6875rem] font-mono text-10 font-medium leading-[1.5] text-txt-muted">
                        <b className="block text-txt font-semibold">{n}</b>
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
              </Sample>
              <Sample title="Temas" note="Oscuro es nativo. El claro conserva la barra superior negra de retransmisión y oscurece el naranja para contraste AA.">
                <Chip>data-theme=&quot;dark&quot;</Chip>
                <Chip>data-theme=&quot;light&quot;</Chip>
                <span className="text-txt-muted text-14">← cambia con el interruptor de la barra</span>
              </Sample>
              <Sample title="Vocabulario de tonos" code="accent · ok · warn · bad · info · neutral" col note={<>Seis tonos para todo lo que informa de un estado. Una puerta o un estado vacío es neutro, nunca <code>bad</code>: el rojo es para fallos y cancelaciones.</>}>
                <div className="flex flex-wrap items-center gap-3">
                  {TONES.map((t) => (
                    <div key={t} className="flex items-center gap-2">
                      <Badge tone={t}>{TONE_LABEL[t]}</Badge>
                      <code className="font-mono text-11 text-txt-dim">{t}</code>
                    </div>
                  ))}
                </div>
              </Sample>
              <Sample title="Tabla de estados" code="<StatusChip tone label>" col note={<><code>live</code> es naranja sólido con punto y solo vale para lo que ocurre ahora. Abierto en verde, en juego en ámbar, próximamente en azul, finalizado en gris y cancelado en rojo.</>}>
                <div className="grid w-full grid-cols-1 gap-2">
                  {STATUS_TABLE.map(([tone, label, meaning]) => (
                    <div key={tone} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-dashed border-line pb-2 last:border-b-0 last:pb-0">
                      <code className="w-20 font-mono text-12 text-txt-dim">{tone}</code>
                      <span className="w-32"><StatusChip tone={tone} label={label} /></span>
                      <span className="min-w-0 basis-full text-12 text-txt-muted sm:basis-0 sm:flex-1">{meaning}</span>
                    </div>
                  ))}
                </div>
              </Sample>
            </Section>

            <Section id="tipografia" foundation kicker="Bases" title="Tipografía" lead="Tres voces: Saira Condensed Italic para titulares (la voz de la señal), Saira para lectura e IBM Plex Mono para datos, etiquetas y todo lo operativo.">
              <Sample title="Escala" code="Saira Condensed · Saira · IBM Plex Mono" col>
                <div className="grid grid-cols-1 gap-[1.125rem] w-full">
                  {[
                    ["Display / 800 italic / text-54", <span key="a" className={cn(DISPLAY, DISPLAY_EM, "text-54")}>Señal <em>en directo</em></span>],
                    ["Título / 800 italic / text-36", <span key="b" className={cn(DISPLAY, "text-36")}>Eventos &amp; Ranking</span>],
                    ["Subtítulo / 700 / text-22", <h4 key="c" className={cn(HEAD4, "text-22")}>Torneo Pixelmon Wingull 2</h4>],
                    ["Cuerpo / Saira 400 / text-15 · text-16", <span key="d" className="max-w-[52ch] text-16">Sumérgete en experiencias inmersivas y forma parte de una comunidad apasionada.</span>],
                    ["Dato / Mono 500–600 / text-10 · text-11", <span key="e" className={MONO_LABEL}>Torneo · Servidor Wingull · 96 plazas</span>],
                  ].map(([meta, node], i) => (
                    <div key={i} className="grid grid-cols-1 sm:grid-cols-[13.125rem_1fr] gap-2 sm:gap-[1.375rem] items-baseline border-b border-dashed border-line pb-4 last:border-b-0 last:pb-0">
                      <span className="font-mono text-11 font-medium leading-[1.6] text-txt-dim">{meta as React.ReactNode}</span>
                      {node as React.ReactNode}
                    </div>
                  ))}
                </div>
              </Sample>
            </Section>

            <Section id="geometria" foundation kicker="Bases" title="Geometría" lead="Nada de radios: la firma es el corte diagonal, y cada forma tiene un trabajo. Una escalera fija de peldaños: los de cutLadder, y cada familia usa solo un subconjunto de ellos. Y una barra de acento de 4px. El corte siempre cae hacia la derecha, como un banner de retransmisión.">
              <Sample
                title="Escalera de corte"
                code="chamfer-N · corner-N · slant-N · seal-N"
                col
                note={<>Un peldaño de la escalera en lugar de un valor literal. Retirado: los valores literales [--cut:Npx] y los tres cortes fijos; usa un peldaño.</>}
              >
                <div className="grid w-full grid-cols-1 gap-4">
                  {GEOMETRY_ROLES.map((r) => (
                    <div key={r.family} className="grid grid-cols-1 gap-3 border-b border-dashed border-line pb-4 last:border-b-0 last:pb-0 sm:grid-cols-[14rem_1fr]">
                      <div>
                        <code className="font-mono text-13 text-accent">{r.family === "square" ? "recto" : r.family}</code>
                        <b className="mt-1 block text-13 text-txt">{r.name}</b>
                        <p className="mt-1 text-12 leading-[1.5] text-txt-muted">{r.role}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {r.family === "square" ? (
                          <div className={BOX}>recto</div>
                        ) : (
                          <GeometryRungs family={r.family} />
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[14rem_1fr]">
                    <div>
                      <code className="font-mono text-13 text-accent">barra</code>
                      <b className="mt-1 block text-13 text-txt">Barra de acento</b>
                      <p className="mt-1 text-12 leading-[1.5] text-txt-muted">Marca de selección: 4px, en acento; en un aviso toma el tono del estado.</p>
                    </div>
                    <div>
                      <div className="grid h-12 w-20 place-items-center border border-solid border-line-2 border-l-4 border-l-accent bg-panel-2 font-mono text-10 font-medium leading-none text-txt-muted">
                        4px
                      </div>
                    </div>
                  </div>
                </div>
              </Sample>
              <Sample title="Espaciado" code="ritmo 4px" col>
                <div className="w-full overflow-x-auto">
                <div className="grid gap-[0.625rem] min-w-max">
                  {(
                    [
                      [4, "micro"],
                      [8, "chip"],
                      [16, "grupo"],
                      [24, "tarjeta"],
                      [40, "bloque"],
                      [84, "sección"],
                    ] as const
                  ).map(([n, l]) => (
                    <div key={n} className="flex items-center gap-4 whitespace-nowrap font-mono text-11 font-medium leading-none text-txt-muted">
                      <i className="h-[1.125rem] bg-accent-soft border border-solid border-accent-line" style={{ width: n * 3 }} />
                      {n}px · {l}
                    </div>
                  ))}
                </div>
                </div>
              </Sample>
            </Section>

            <Section id="escalas" foundation kicker="Bases" title="Escalas" lead={<>Tamaño de texto e interletrado con nombre. La clase dice los píxeles a escala 1 (<code>text-14</code> son 14px), pero el valor está en rem, así que la escala de interfaz y el zoom del navegador los mueven juntos. Fuera de la escala, un valor arbitrario necesita un motivo.</>}>
              <Sample title="Tamaño de texto" code="text-8 … text-54" col note={<>Solo tamaño: la altura de línea se pone aparte (<code>text-14/[1.5]</code>). Las claves viven en <code>packages/tailwind-config/base.ts</code> y también en <code>SCALE_KEYS</code> de <code>cn.ts</code>; sin eso, tailwind-merge lee <code>text-12</code> como un color.</>}>
                <div className="grid w-full grid-cols-1 gap-1">
                  {TYPE_SCALE.map(([cls, px]) => (
                    <div key={cls} className="grid grid-cols-[9.5rem_minmax(0,1fr)] items-baseline gap-4 border-b border-dashed border-line py-1.5 last:border-b-0">
                      <span className="whitespace-nowrap font-mono text-11 text-txt-dim">
                        {cls} · {px / 16}rem
                      </span>
                      <span className={cn("overflow-x-clip whitespace-nowrap", cls, px >= 24 ? DISPLAY : "font-body", "leading-[1.25]")}>
                        {px >= 24 ? "Señal en directo" : "Torneo Pixelmon · 96 plazas · inscripción abierta"}
                      </span>
                    </div>
                  ))}
                  <ScaleParity />
                </div>
              </Sample>
              <Sample title="Interletrado" code="tracking-*" col>
                <div className="grid w-full grid-cols-1 gap-1">
                  {TRACKING.map(([cls, value, use, sample]) => (
                    <div key={cls} className="grid grid-cols-1 items-baseline gap-1 border-b border-dashed border-line py-2 last:border-b-0 sm:grid-cols-[13rem_1fr_14rem] sm:gap-4">
                      <span className="font-mono text-11 text-txt-dim">
                        {cls} · {value}
                      </span>
                      <span className={cn(sample, cls)}>{use === "display" ? "Eventos y ranking" : "Torneo · Servidor Wingull"}</span>
                      <span className="text-12 text-txt-muted">{TRACKING_USE[use]}</span>
                    </div>
                  ))}
                </div>
              </Sample>
            </Section>

            <Section id="elevacion" foundation kicker="Bases" title="Elevación y capas" lead={<>Tres sombras y una sola pila de capas. Una sombra dice qué flota; la capa decide qué tapa a qué, y por eso hay una tabla y no números sueltos.</>}>
              <Sample title="Sombras" code="shadow-raise · shadow-pop · shadow-overlay" note={<><code>pop</code> es <code>raise</code> con la línea de acento encima: la llevan los menús y popovers anclados a un control. Las tres se redefinen en el tema claro.</>}>
                <div className="grid w-full grid-cols-1 gap-8 py-4 sm:grid-cols-3">
                  {ELEVATION.map(([cls, use]) => (
                    <div key={cls} className={cn("grid h-28 place-items-center border border-line bg-panel-2 px-4 text-center", cls)}>
                      <span>
                        <b className="block font-mono text-12 text-txt">{cls}</b>
                        <span className="text-12 text-txt-muted">{use}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </Sample>
              <Sample title="Capas" code="z-sticky … z-toast" col note={<>Tabla de medidas, no un componente. Los menús y popovers en portal van en <code>z-float</code>, por encima de <code>z-modal</code>: un menú abierto dentro de un modal tiene que verse. Los avisos van por encima de todo.</>}>
                <div className="w-full overflow-x-auto">
                <table className="w-full border-collapse text-left text-13">
                  <thead>
                    <tr className="border-b border-line font-mono text-11 uppercase tracking-caps text-txt-muted">
                      <th className="py-2 pr-4 font-medium">Clase</th>
                      <th className="py-2 pr-4 font-medium">z-index</th>
                      <th className="py-2 font-medium">Qué va ahí</th>
                    </tr>
                  </thead>
                  <tbody>
                    {LAYERS.map(([cls, z, use]) => (
                      <tr key={cls} className="border-b border-dashed border-line last:border-b-0">
                        <td className="py-2 pr-4 font-mono text-12 text-accent">{cls}</td>
                        <td className="py-2 pr-4 font-mono text-12 tabular-nums">{z}</td>
                        <td className="py-2 text-txt-muted">{use}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </Sample>
            </Section>

            <Section id="controles" foundation kicker="Bases" title="Controles" lead={<>Tres alturas para todo lo que se pulsa o se rellena: 32, 40 y 48px. Botón, botón de icono y campo comparten caja, así que una barra con controles mezclados queda en una línea.</>}>
              <Sample title="Alturas" code="h-control-sm · md · lg" col note={<>Medidas a escala de interfaz 100%: <code>sm</code> 32, <code>md</code> 40 y <code>lg</code> 48.</>}>
                <div className="grid w-full grid-cols-1 gap-4">
                  {(["sm", "md", "lg"] as const).map((s) => (
                    <div key={s} className="flex flex-wrap items-center gap-3 border-b border-dashed border-line pb-4 last:border-b-0 last:pb-0">
                      <span className="w-[8.5rem] font-mono text-11 text-txt-dim">
                        h-control-{s} · {CONTROL_PX[s]}px
                      </span>
                      <Button size={s}>Inscribirse</Button>
                      <IconButton size={s} name="search" aria-label="Buscar" />
                      {s !== "lg" && <Input size={s} placeholder="Buscar jugador" className="w-48" />}
                    </div>
                  ))}
                </div>
              </Sample>
              <Sample title="Dos voces de botón" code="voice loud · quiet" col note={<>Voz alta para páginas, estados vacíos, puertas y llamadas principales. Voz baja para barras de herramienta, cabeceras de panel, avisos y filas densas. Nunca las dos en el mismo grupo de botones.</>}>
                <div className="grid w-full grid-cols-1 gap-4">
                  <div className="flex flex-wrap items-center gap-3 border-b border-dashed border-line pb-4">
                    <span className="w-[8.5rem] font-mono text-11 text-txt-dim">voice=&quot;loud&quot;</span>
                    <Button variant="pri">Inscribirse</Button>
                    <Button>Ver reglamento</Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="w-[8.5rem] font-mono text-11 text-txt-dim">voice=&quot;quiet&quot;</span>
                    <Button voice="quiet" size="sm" variant="pri">Guardar</Button>
                    <Button voice="quiet" size="sm">Exportar</Button>
                  </div>
                </div>
              </Sample>
            </Section>

            <Section id="foco" foundation kicker="Bases" title="Foco" lead={<>Un <code>clip-path</code> recorta también el contorno de foco, así que en una forma cortada el anillo normal no se ve. Hay cuatro recetas y la forma decide cuál. Recorre esta sección con Tab: todos los elementos deben mostrar el foco con claridad.</>}>
              <Sample title="Las cuatro recetas" col note={<>El color sale de <code>--focus-line</code> (por defecto, la línea de acento). Un control sobre fondo naranja lo cambia, como el botón primario: <code>[--focus-line:var(--naranja-ink)]</code>. El guardián <code>check-v3-conventions</code> falla si un elemento recortado y enfocable no lleva ninguna receta.</>}>
                <div className="grid w-full gap-5">
                  <FocusRow cls="focus-ring" rule="Contorno de 2px separado 3px. Para lo que no está recortado: enlaces, cajas rectas.">
                    <a href="#foco" data-focus-specimen="ring" className="focus-ring text-14 text-accent-bright underline underline-offset-2">
                      Ver el reglamento
                    </a>
                  </FocusRow>
                  <FocusRow cls="focus-inset" rule="Sombra interior. Para filas y pestañas dentro de un contenedor con overflow, donde el contorno quedaría cortado.">
                    <div className="w-64 overflow-hidden border border-line">
                      <button type="button" data-focus-specimen="inset" className="focus-inset block w-full px-3 py-2 text-left text-13 hover:bg-panel-2">
                        Fila de una lista
                      </button>
                      <button type="button" className="focus-inset block w-full border-t border-line px-3 py-2 text-left text-13 hover:bg-panel-2">
                        Otra fila
                      </button>
                    </div>
                  </FocusRow>
                  <FocusRow cls="focus-edge" rule="El borde pasa a acento. Para formas recortadas con borde: chips, etiquetas.">
                    <button type="button" data-focus-specimen="edge" className="focus-edge cut-tag cut-tag-edge [--cut-line:var(--line-2)] h-control-sm border border-line-2 bg-panel-2 px-3 font-mono text-11 uppercase tracking-caps text-txt-muted">
                      Regulación H
                    </button>
                  </FocusRow>
                  <FocusRow cls="focus-cut" rule="Engorda el trazo dibujado del corte (--cut-w) y lo aclara. Para las formas .cut-frame: botones.">
                    <Button data-focus-specimen="cut">Secundario</Button>
                    <Button variant="pri">Primario</Button>
                    <Button variant="danger">Peligro</Button>
                  </FocusRow>
                </div>
              </Sample>
            </Section>
    </>
  )
}

// Full class names, written out so Tailwind generates them (a `text-${n}` template
// would not be).
const TYPE_SCALE = [
  ["text-8", 8], ["text-9", 9], ["text-10", 10], ["text-11", 11], ["text-12", 12], ["text-13", 13],
  ["text-14", 14], ["text-15", 15], ["text-16", 16], ["text-18", 18], ["text-20", 20], ["text-22", 22],
  ["text-24", 24], ["text-28", 28], ["text-32", 32], ["text-36", 36], ["text-44", 44], ["text-54", 54],
] as const

/** Flags a scale key the showcase does not draw, so a new size cannot be added
 *  to the config without appearing here. Renders nothing while they agree. */
function ScaleParity() {
  const shown = new Set<string>(TYPE_SCALE.map(([c]) => c.slice(5)))
  const missing = SCALE_KEYS.fontSize.filter((k) => !shown.has(k))
  if (missing.length === 0) return null
  return (
    <p role="alert" className="mt-2 border border-bad px-3 py-2 font-mono text-12 text-bad">
      Falta en el escaparate: {missing.map((k) => `text-${k}`).join(", ")}
    </p>
  )
}

const TRACKING_USE = {
  display: "Titulares en display",
  text: "Subtítulos y texto en mayúsculas",
  caps: "Etiquetas en mono",
} as const

const TRACKING = [
  ["tracking-snug", "-0.005em", "display", DISPLAY.replace(/tracking-\S+/, "") + " text-28"],
  ["tracking-text", "0.02em", "text", HEAD4.replace(/tracking-\S+/, "") + " text-18"],
  ["tracking-display", "0.05em", "text", HEAD4.replace(/tracking-\S+/, "") + " text-18"],
  ["tracking-caps", "0.08em", "caps", "font-mono text-12 uppercase"],
  ["tracking-caps-wide", "0.14em", "caps", "font-mono text-11 uppercase"],
  ["tracking-spread", "0.18em", "caps", "font-mono text-10 uppercase"],
] as const

const ELEVATION = [
  ["shadow-raise", "Desplegables, cajones, avisos"],
  ["shadow-pop", "Menús y popovers anclados"],
  ["shadow-overlay", "Modales"],
] as const

const LAYERS = [
  ["z-sticky", 30, "Barras pegajosas dentro de una página"],
  ["z-nav", 60, "Barra superior del sitio"],
  ["z-dropdown", 70, "Desplegables de la barra"],
  ["z-drawer", 80, "Cajones y menú móvil"],
  ["z-tooltip", 90, "Tooltips"],
  ["z-modal", 920, "Fondo y panel de los modales"],
  ["z-float", 950, "Menús, popovers y hover cards en portal"],
  ["z-toast", 980, "Avisos"],
] as const

const TONE_LABEL = { accent: "Destacado", ok: "Correcto", warn: "Aviso", bad: "Error", info: "Información", neutral: "Neutro" } as const

const STATUS_TABLE = [
  ["live", "En directo", "Ocurre ahora: un evento o torneo en marcha (las tarjetas de evento lo rotulan «En curso»)"],
  ["open", "Abierto", "Se puede actuar ahora: inscripción abierta"],
  ["playing", "En juego", "En marcha pero no es el titular: una partida, una ronda, un trabajo"],
  ["soon", "Próximamente", "Programado, aún sin acción posible"],
  ["finished", "Finalizado", "Terminado"],
  ["cancelled", "Cancelado", "Cancelado o retirado"],
] as const

function GeometryRungs({ family }: { family: GeometryFamily }) {
  return (
    <>
      {GEOMETRY_LADDER[family].map((n) => (
        <div key={n} className={cn(GEOMETRY_CLASS[family][n], BOX)}>
          {n === "0" ? "0 · recto" : `${n}px`}
        </div>
      ))}
    </>
  )
}

const BOX =
  "grid h-12 w-20 place-items-center border border-solid border-line-2 bg-panel-2 font-mono text-10 font-medium leading-none text-txt-muted [--cut-line:var(--line-2)]"

const CONTROL_PX = { sm: 32, md: 40, lg: 48 } as const

function FocusRow({ cls, rule, children }: { cls: string; rule: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-3 border-b border-dashed border-line pb-5 last:border-b-0 last:pb-0 sm:grid-cols-[15rem_1fr]">
      <div>
        <code className="font-mono text-13 text-accent">.{cls}</code>
        <p className="mt-1 text-12 leading-[1.5] text-txt-muted">{rule}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}
