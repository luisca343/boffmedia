"use client"

import * as React from "react"
import { Sample, Section, Swatches } from "../showcase-shared"
import { Card, Panel, Seal } from "@/app/smartrotom/gobierno/_components/ui"

const PAPER = [
  ["bg-gt-paper-bg", "paper-bg · la página"],
  ["bg-gt-paper-0", "paper-0 · la ficha"],
  ["bg-gt-paper-1", "paper-1 · el panel"],
  ["bg-gt-paper-2", "paper-2 · hundido"],
  ["bg-gt-paper-3", "paper-3 · más hondo"],
] as const

const INK = [
  ["bg-gt-ink-900", "ink-900 · titulares"],
  ["bg-gt-ink-700", "ink-700 · cuerpo"],
  ["bg-gt-ink-500", "ink-500 · secundario"],
  ["bg-gt-ink-400", "ink-400 · apagado"],
  ["bg-gt-ink-300", "ink-300 · tenue"],
] as const

const CORE = [
  ["bg-gt-civic", "civic · verde municipal"],
  ["bg-gt-civic-tint", "civic-tint"],
  ["bg-gt-gold", "gold · ocre heráldico"],
  ["bg-gt-gold-tint", "gold-tint"],
  ["bg-gt-line-strong", "line-strong"],
] as const

const DEPS = [
  ["bg-gt-dep-urbanismo", "urbanismo · arcilla"],
  ["bg-gt-dep-seguridad", "seguridad · marino"],
  ["bg-gt-dep-hacienda", "hacienda · verde"],
  ["bg-gt-dep-justicia", "justicia · burdeos"],
  ["bg-gt-dep-poblacion", "poblacion · pizarra"],
] as const

const STATUS = [
  ["bg-gt-ok", "ok"],
  ["bg-gt-warn", "warn"],
  ["bg-gt-danger", "danger · bad"],
  ["bg-gt-info", "info"],
  ["bg-gt-accent", "accent · themeable"],
] as const

export function GtBasesChapter() {
  return (
    <>
      <Section
        id="gt-color"
        kicker="Gobierno de Teras"
        title="Color"
        lead="Papel crema cálido, tinta casi negra pero templada, verde municipal y ocre heráldico. Es un sistema sólo en claro: el papel ES el diseño, así que la app ignora el modo del selector de temas."
      >
        <Sample
          title="Papel"
          code="gt-paper-bg · gt-paper-0 … gt-paper-3"
          app="gt"
          canvas={false}
          note={<>Cinco superficies, de la página al cajón más hondo. El fondo lleva además <code>gt-paper</code>: un grano cálido y un guilloché grabado en aspa — el patrón de seguridad que hace que la superficie se lea como un documento oficial y no como un div beige.</>}
        >
          <Swatches tokens={PAPER} />
        </Sample>

        <Sample
          title="Tinta"
          code="gt-ink-900 … gt-ink-300"
          app="gt"
          canvas={false}
          note="Ninguna tinta es neutra: todas tiran a marrón. Un gris frío sobre papel crema se ve sucio, no impreso."
        >
          <Swatches tokens={INK} />
        </Sample>

        <Sample
          title="Núcleo cívico"
          code="gt-civic · gt-gold"
          app="gt"
          canvas={false}
          note={<>El verde manda y el oro consagra: el oro marca el sello, el filo superior de una ficha oficial (<code>gt-edge-gold</code>), el departamento de Gobierno y el botón dorado de las acciones oficiales, que lleva un relleno más hondo para que la letra blanca se lea.</>}
        >
          <Swatches tokens={CORE} />
        </Sample>

        <Sample
          title="Departamentos"
          code="gt-dep-*"
          app="gt"
          canvas={false}
          note={<>El color de un departamento es su identidad y NO sigue al acento: pase lo que pase con <code>data-accent</code>, Seguridad sigue siendo marino. Se aplica como <code>--gt-dep</code> en la franja lateral (<code>gt-spine</code>) de fichas, filas y avisos.</>}
        >
          <Swatches tokens={DEPS} />
        </Sample>

        <Sample
          title="Estado y acento"
          code="gt-ok · gt-warn · gt-danger · gt-info · gt-accent"
          app="gt"
          canvas={false}
          note={
            <>
              Los estados van apagados a propósito: sobre papel, un rojo saturado grita. El acento es el
              único eje temático — <code>data-accent=&quot;civic | navy | burgundy | gold&quot;</code> en la
              raíz repinta <code>--gt-accent</code>, y es identidad de la app, no de la plataforma.
            </>
          }
        >
          <Swatches tokens={STATUS} />
        </Sample>
      </Section>

      <Section
        id="gt-tipografia"
        kicker="Gobierno de Teras"
        title="Tipografía"
        lead="Tres familias con tres trabajos que no se solapan: la serif graba, la sans informa y la mono etiqueta."
      >
        <Sample title="Las tres voces" code="font-gt-display · font-gt · font-gt-mono" app="gt" col>
          <div>
            <div className="font-gt-mono text-[0.6875rem] font-bold uppercase tracking-[.1em] text-gt-ink-500">
              font-gt-display · Libre Baskerville
            </div>
            <div className="mt-1 font-gt-display text-[1.875rem] leading-[1.05] text-gt-ink-900">
              Gobierno de Teras
            </div>
            <div className="mt-1 font-gt-display text-[1.875rem] tabular-nums leading-[1.05] text-gt-ink-900">
              248.600 ₽
            </div>
          </div>

          <hr className="gt-rule my-2 w-full" />

          <div>
            <div className="font-gt-mono text-[0.6875rem] font-bold uppercase tracking-[.1em] text-gt-ink-500">
              font-gt · Public Sans
            </div>
            <p className="mt-1 max-w-[52ch] text-[0.84375rem] leading-relaxed text-gt-ink-700">
              Toda la interfaz —botones, formularios, filas de tabla, cuerpo de una denuncia— va en Public
              Sans. Es la voz administrativa: legible y sin opinión.
            </p>
          </div>

          <hr className="gt-rule my-2 w-full" />

          <div>
            <div className="font-gt-mono text-[0.6875rem] font-bold uppercase tracking-[.1em] text-gt-ink-500">
              font-gt-mono · Space Mono
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 font-gt-mono text-[0.6875rem] uppercase tracking-[.12em] text-gt-ink-600">
              <span>EXP-0042</span>
              <span>M-2210</span>
              <span>B-07</span>
              <span>Placa I-014</span>
              <span>Hora oficial</span>
            </div>
          </div>
        </Sample>

        <Sample
          title="La regla de la cifra"
          code="font-gt-display + tabular-nums"
          app="gt"
          note={<>Toda cifra grande es Baskerville con <code>tabular-nums</code>, nunca la sans. Es un gobierno: las columnas de dinero tienen que cuadrar unas sobre otras, y una cifra grabada pesa más que una cifra impresa.</>}
        >
          <div className="flex gap-8">
            {[
              ["248.600 ₽", "Tesorería"],
              ["27", "Parcelas"],
              ["4", "Buscados"],
            ].map(([v, l]) => (
              <div key={l}>
                <div className="font-gt-display text-[1.875rem] leading-[1.05] tabular-nums text-gt-ink-900">{v}</div>
                <div className="mt-1 font-gt-mono text-[0.6875rem] font-bold uppercase tracking-[.06em] text-gt-ink-500 break-words">
                  {l}
                </div>
              </div>
            ))}
          </div>
        </Sample>
      </Section>

      <Section
        id="gt-geometria"
        kicker="Gobierno de Teras"
        title="Geometría y grabado"
        lead="Radios cortos y cuatro utilidades que Tailwind no sabe decir. Ninguna es decorativa: cada una es una convención de un documento impreso."
      >
        <Sample title="Superficies" code="rounded-gt-sm 5px · rounded-gt 8px" app="gt" grid>
          <Card className="p-4">
            <div className="font-gt-display text-[0.9375rem] text-gt-ink-900">Card</div>
            <p className="mt-1 text-[0.78125rem] text-gt-ink-600">Papel levantado. Toda ficha del registro.</p>
          </Card>
          <Panel className="p-4">
            <div className="font-gt-display text-[0.9375rem] text-gt-ink-900">Panel</div>
            <p className="mt-1 text-[0.78125rem] text-gt-ink-600">Papel de fondo. Agrupa, no destaca.</p>
          </Panel>
        </Sample>

        <Sample
          title="El grabado"
          code="gt-edge-gold · gt-spine · gt-rule"
          app="gt"
          col
          note={<><code>gt-edge-gold</code> es el filo grabado de una ficha oficial. <code>gt-spine</code> es la franja del departamento — su color llega como <code>--gt-dep</code> en un <code>style</code> en línea, porque es un dato, no una clase. <code>gt-rule</code> es el doble filete que separa las secciones de un documento.</>}
        >
          <Card edgeGold className="w-full p-4">
            <div className="font-gt-mono text-[0.6875rem] font-bold uppercase tracking-[.14em] text-gt-ink-500">
              Documento oficial
            </div>
            <div className="mt-1 font-gt-display text-[1.0625rem] text-gt-ink-900">Filo de oro grabado</div>
          </Card>

          <Card dep="justicia" className="w-full p-4">
            <div className="font-gt-display text-[0.9375rem] text-gt-ink-900">Franja de departamento</div>
            <p className="mt-1 text-[0.78125rem] text-gt-ink-600">Justicia · burdeos</p>
          </Card>

          <hr className="gt-rule w-full" />
        </Sample>

        <Sample
          title="El sello"
          code="animate-gt-seal"
          app="gt"
          note={<>La leyenda circular gira una vez cada 90 s: lo bastante lento para leerse como un grabado que se mueve y no como un spinner. <code>motion-reduce</code> la detiene en seco.</>}
        >
          <div className="flex items-center gap-6">
            <Seal size={88} />
            <Seal size={48} />
            <Seal size={26} ring={false} />
          </div>
        </Sample>
      </Section>
    </>
  )
}
