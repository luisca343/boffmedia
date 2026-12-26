"use client"

import * as React from "react"
import { RoadSign, RoadsidePicture, RoundaboutPlan, type RoadsideKind } from "@/components/smartrotom/vial"
import { Flash } from "@/app/smartrotom/gobierno/_components/boletin"
import { StatusTag } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui"
import { INITIAL_STATE, type ViariaState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/state"
import { ViariaBoard } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ViariaBoard"
import { ASSET_KINDS } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { assetKey, issueKey } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import type { ViariaTab } from "@/app/smartrotom/gobierno/_utils/viaria/tabs"
import "@/components/smartrotom/vial/vial.css"
import "../../../gobierno/viaria.css"
import { Sample, Section } from "../showcase-shared"
import { GB_ROADS, useDemoDesk } from "./gb-viaria-hook"

const NAMES: Record<RoadsideKind, string> = {
  gantry: "Pórtico", directionSign: "Dirección", speedLimit: "Límite", yield: "Ceda el paso", guardrail: "Quitamiedos", lighting: "Iluminación",
  crossing: "Paso de peatones", signal: "Semáforo", bridge: "Puente", tunnel: "Túnel", pavement: "Firme", beacon: "Baliza",
}
const SHUT = GB_ROADS.causes[0]?.segmentId ?? ""
const RING = GB_ROADS.roundabouts[0]?.nodeId ?? ""
const DAMAGED = GB_ROADS.assets.find((a) => a.state === "missing")?.id ?? ""
const CUT = GB_ROADS.issues.find((i) => i.cutConfirmed)?.id ?? ""

/**
 * Gobierno › Red viaria: the pieces it lends to the road kit and the real screen, section by section, over the
 * sample network. Every board works: what is done in one stays in it.
 */
export function GbRedChapter() {
  return (
    <>
      <Section id="gb-red-cartel" kicker="Gobierno" title="Cartel de dirección" lead={<>El cartel que cuelga en la carretera, con la placa de su vía. Su tamaño sigue al de la letra, así que vale en una lista y en un alzado.</>}>
        <Sample title="Azul de carretera y marrón de lugar" code='<RoadSign road lines tone="blue|brown" />' app="gb" canvas>
          <div style={{ fontSize: 24 }}>
            <RoadSign road="W-1" label="Cartel hacia Doku, Dento y Aoba" lines={[{ arrow: "straight", place: "Doku", far: "1,1 km" }, { arrow: "straight", place: "Dento", far: "3,6 km" }, { arrow: "right", place: "Aoba", far: "3,2 km" }]} />
          </div>
          <div style={{ fontSize: 18 }}>
            <RoadSign tone="brown" label="Cartel hacia el Mirador del Cañón" lines={[{ arrow: "exit", place: "Mirador del Cañón", far: "1,2 km" }]} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-equipo" kicker="Gobierno" title="Señales y equipamiento" lead={<>Un dibujo por cada clase del inventario. Nunca va solo: su nombre está al lado.</>}>
        <Sample title="Las doce clases" code="<RoadsidePicture kind limit />" app="gb" canvas>
          <ul className="grid w-full grid-cols-3 gap-4 sm:grid-cols-6">
            {ASSET_KINDS.map((kind) => (
              <li key={kind} className="flex flex-col items-center gap-2 text-[13px]">
                <span className="h-12 w-12">
                  <RoadsidePicture kind={kind} limit={70} />
                </span>
                {NAMES[kind]}
              </li>
            ))}
          </ul>
        </Sample>
      </Section>

      <Section id="gb-red-rotonda" kicker="Gobierno" title="Rotonda numerada" lead={<>El norte arriba y las salidas contadas desde la entrada elegida. Una salida cerrada sigue contando.</>}>
        <Sample title="Entrada, salida elegida y salida cerrada" code="<RoundaboutPlan arms chosen />" app="gb" canvas>
          <div className="h-52 w-52" style={{ color: "var(--ok)", "--vl-accent": "var(--ok)", "--vl-road": "var(--h)" } as React.CSSProperties}>
            <RoundaboutPlan
              label="Rotonda con tres salidas, la tercera cerrada"
              chosen="b"
              arms={[
                { id: "a", angle: Math.PI, text: "E", state: "entry" },
                { id: "b", angle: 0.4, text: "1", state: "exit" },
                { id: "c", angle: -0.7, text: "2", state: "open" },
                { id: "d", angle: -1.6, text: "3", state: "shut" },
              ]}
            />
          </div>
        </Sample>
      </Section>

      <Section id="gb-red-estados" kicker="Gobierno" title="Estado de un tramo" lead={<>El color acompaña, la palabra manda.</>}>
        <Sample title="Abierto, cerrado, cortado, en pausa y por verificar" code="<StatusTag status />" app="gb" canvas>
          <StatusTag status="open" />
          <StatusTag status="closed" />
          <StatusTag status="cut" />
          <StatusTag status="paused" />
          <StatusTag status="pending" />
        </Sample>
      </Section>

      <Section id="gb-red-plano" kicker="Gobierno" title="Plano" lead={<>El mapa y la ficha de lo elegido: un tramo, una rotonda o un viaje de prueba.</>}>
        <Board title="Tramo cerrado" tab="plano" start={{ plano: { ...INITIAL_STATE.plano, pick: { kind: "segment", id: SHUT } } }} />
        <Board title="Rotonda" tab="plano" start={{ plano: { ...INITIAL_STATE.plano, pick: { kind: "node", id: RING } } }} />
        <Board title="Viaje de prueba" tab="plano" start={{ plano: { ...INITIAL_STATE.plano, trip: { from: "n4", to: "n5" } } }} />
      </Section>

      <Section id="gb-red-vias" kicker="Gobierno" title="Vías" lead={<>Cada vía con su mapa y su recorrido en línea recta, con el kilómetro de cada cruce.</>}>
        <Board title="Registro de vías" tab="vias" />
      </Section>

      <Section id="gb-red-senales" kicker="Gobierno" title="Señales" lead={<>Los carteles se escriben y se ven como quedarán. Del resto se dice si está, si tiene daños o si falta.</>}>
        <Board title="Editor de un cartel" tab="senales" />
        <Board title="Una señal que falta" tab="senales" start={{ senales: { ...INITIAL_STATE.senales, key: assetKey(DAMAGED) } }} />
      </Section>

      <Section id="gb-red-conservacion" kicker="Gobierno" title="Conservación" lead={<>Partes y obras en una lista. La ficha dice qué falta y ofrece el paso siguiente.</>}>
        <Board title="Un corte confirmado" tab="conservacion" start={{ conservacion: { ...INITIAL_STATE.conservacion, key: issueKey(CUT) } }} />
      </Section>

      <Section id="gb-red-historial" kicker="Gobierno" title="Historial" lead={<>Qué cambió, de qué a qué, quién lo hizo y por qué.</>}>
        <Board title="Historial de la red" tab="historial" />
      </Section>

      <Section id="gb-red-juego" kicker="Gobierno" title="Ventana del juego" lead={<>La misma pantalla en los 854 × 432 de Minecraft.</>}>
        <Board title="Plano · 854 × 432" tab="plano" width={806} height={378} />
      </Section>

      <Section id="gb-red-fuera" kicker="Gobierno" title="Fuera del juego" lead={<>Sin Minecraft no hay red que leer. Los carteles y el historial siguen ahí.</>}>
        <Board title="Sin conexión con el juego" tab="plano" height={320} over={{ live: false }} />
      </Section>
    </>
  )
}

function Board({ title, tab: first, start, width, height = 700, over }: { title: string; tab: ViariaTab; start?: Partial<ViariaState>; width?: number; height?: number; over?: Partial<ViariaDesk> }) {
  const desk = useDemoDesk(over)
  const [tab, setTab] = React.useState(first)
  const [state, setState] = React.useState<ViariaState>({ ...INITIAL_STATE, ...start })
  const [flash, setFlash] = React.useState<string | null>(null)
  return (
    <Sample title={title} code={`<ViariaBoard tab="${first}" />`} app="gb" canvas padded={false}>
      <div className="w-full overflow-x-auto">
        <div className="gb-app flex flex-col [container-type:size]" style={{ width: width ?? "100%", minWidth: width ? undefined : 960, height }}>
          <ViariaBoard
            tab={tab}
            onTab={setTab}
            desk={desk}
            roads="ready"
            registers="ready"
            onRetry={() => undefined}
            state={state}
            onState={(patch) => setState((s) => ({ ...s, ...patch }))}
            guard={(proceed) => proceed()}
            onDirty={() => undefined}
            say={setFlash}
            onDownload={() => setFlash("En la app se descarga un archivo.")}
          />
          {flash ? <Flash message={flash} onClose={() => setFlash(null)} /> : null}
        </div>
      </div>
    </Sample>
  )
}
