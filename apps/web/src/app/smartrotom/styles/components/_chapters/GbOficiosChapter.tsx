"use client"

import * as React from "react"
import { OficiosBoard } from "@/app/smartrotom/gobierno/_components/despacho/OficiosBoard"
import type { Oficio } from "@/app/smartrotom/gobierno/_types"
import "../../../gobierno/oficios.css"
import { Sample, Section } from "../showcase-shared"

const NOW = new Date("2026-12-26T14:32:00").getTime()
const LUIS = { uuid: "l", username: "Luis" }
const HELD: Oficio = {
  id: "WINGULL2_MECANICO",
  pending: 0,
  checkedAt: "2026-12-26T14:31:00",
  holders: [
    { uuid: "b", username: "Beto", since: "2026-12-24T18:05:00", grantedBy: LUIS, applied: true },
    { uuid: "c", username: "Carla", since: "2026-12-26T09:10:00", grantedBy: null, applied: true },
    { uuid: "a", username: "Aida", since: "2026-12-26T13:20:00", grantedBy: LUIS, applied: true },
  ],
}
const WAITING: Oficio = { ...HELD, pending: 1, holders: HELD.holders.map((h) => (h.uuid === "a" ? { ...h, applied: false } : h)) }

/** Gobierno › Población › Oficios: who holds each trade and whether the game server already has it. */
export function GbOficiosChapter() {
  return (
    <>
      <Section id="gb-ofi-lista" kicker="Gobierno" title="Quién tiene cada oficio" lead={<>Arriba, si el servidor tiene la misma lista. Un oficio solo cuenta en el juego cuando pone «Aplicado».</>}>
        <Board title="Todo aplicado" start={HELD} />
        <Board title="Nadie todavía" start={{ ...HELD, holders: [] }} height={400} />
      </Section>
      <Section id="gb-ofi-espera" kicker="Gobierno" title="El servidor no responde" lead={<>El cambio queda guardado y se aplica solo. El botón lo vuelve a intentar sin esperar.</>}>
        <Board title="Un cambio en espera" start={WAITING} />
      </Section>
      <Section id="gb-ofi-lectura" kicker="Gobierno" title="Quien solo mira" lead={<>Los demás oficiales ven la lista. El motivo está escrito, no escondido en el botón.</>}>
        <Board title="Sin permiso" start={HELD} why="Solo el Alcalde y la administración dan y quitan oficios." />
        <Board title="Ventana del juego · 854 × 432" start={HELD} width={806} height={378} />
      </Section>
    </>
  )
}

/** Works in memory: «Quitar» takes the person off and «Volver a intentar» applies what waits. */
function Board({ title, start, why = null, width, height = 560 }: { title: string; start: Oficio; why?: string | null; width?: number; height?: number }) {
  const [oficio, setOficio] = React.useState(start)
  return (
    <Sample title={title} code="<OficiosBoard oficios now locked why />" app="gb" canvas padded={false}>
      <div className="w-full overflow-x-auto">
        <div className="gb-app flex flex-col [container-type:size]" style={{ width: width ?? "100%", minWidth: width ? undefined : 960, height }}>
          <OficiosBoard
            oficios={[oficio]}
            now={NOW}
            locked={why !== null}
            why={why}
            retrying={false}
            onGive={() => setOficio(start)}
            onTake={(_, holder) => setOficio((o) => ({ ...o, holders: o.holders.filter((h) => h.uuid !== holder.uuid) }))}
            onRetry={() => setOficio((o) => ({ ...o, pending: 0, holders: o.holders.map((h) => ({ ...h, applied: true })) }))}
          />
        </div>
      </div>
    </Sample>
  )
}
