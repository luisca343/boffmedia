"use client"

import * as React from "react"
import { BoardSign } from "@/app/smartrotom/misiones/_components/BoardSign"
import { BoardMemo, BoardSlip } from "@/app/smartrotom/misiones/_components/BoardStatus"
import { Seal } from "@/app/smartrotom/misiones/_components/Seal"
import type { SealState } from "@/app/smartrotom/misiones/_types"
import { Sample, Section } from "../showcase-shared"

// Los seis sellos, en el orden en que el tablón los lee: lo que puedes hacer, lo que haces, y la historia.
const SEAL_STATES: readonly (readonly [SealState, string])[] = [
  ["available", "Disponible"],
  ["active", "Vigente"],
  ["ready", "Cumplida"],
  ["locked", "Sellada"],
  ["completed", "Completada"],
  ["failed", "Fallida"],
]

export function MsPrimitivasChapter() {
  return (
    <>
      <Section
        id="ms-sellos"
        kicker="Misiones · ms-*"
        title="Sellos"
        lead="El estado de un encargo se lee en la cera, no en el color de un texto. Cada sello difiere en luminosidad además de en tono, así que ninguno descansa sólo en el color."
      >
        <Sample
          app="ms"
          title="Sello de cera"
          code="<Seal state />"
          note="La marca y el color salen del estado; el color entra como fill de SVG, nunca como clase dinámica. Sin etiqueta, el SVG lleva el nombre del estado."
        >
          {SEAL_STATES.map(([state, name]) => (
            <div key={state} className="ms-paper flex flex-col items-center gap-2 px-4 py-3">
              <Seal state={state} size={58} />
              <span className="font-ms-uppercase text-[0.6875rem] uppercase tracking-[.16em] text-ms-ink-3">{name}</span>
            </div>
          ))}
        </Sample>
        <Sample app="ms" title="Sello con etiqueta" code="<Seal state label />" note="La palabra va al lado, en la tinta del propio sello." col>
          <div className="ms-paper flex w-full flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
            {SEAL_STATES.map(([state]) => (
              <Seal key={state} state={state} label size={28} />
            ))}
          </div>
        </Sample>
      </Section>

      <Section
        id="ms-rotulos"
        kicker="Misiones · ms-*"
        title="Rótulo"
        lead="Cada pantalla cuelga su nombre de un letrero de madera. Es el único h1 de la página."
      >
        <Sample app="ms" title="Letrero" code="<BoardSign title />" note="Con cifra: el título y el recuento van en el mismo rótulo." col>
          <BoardSign title="El Tablón" count={12} />
        </Sample>
        <Sample app="ms" title="Letrero con etiqueta colgada" code="<BoardSign>…</BoardSign>" note="Los hijos cuelgan bajo el letrero: aquí, dónde está el jugador." col>
          <BoardSign title="En ruta">
            <span className="ms-etiq">
              <span className="ms-etiq-b">Pueblo Paleta</span>
            </span>
          </BoardSign>
        </Sample>
      </Section>

      <Section
        id="ms-avisos"
        kicker="Misiones · ms-*"
        title="Avisos"
        lead="El tablón no usa toasts: cuando algo no está, o no se puede leer, lo dice un memorándum mecanografiado clavado en el corcho, con una salida si la hay."
      >
        <Sample app="ms" title="Memorándum" code="<BoardMemo />" note="Dice qué hay (o qué no) y, si procede, adónde ir. Un fallo usa role=alert." col>
          <BoardMemo role="status">No hay encargos clavados en el tablón.</BoardMemo>
          <BoardMemo role="status" action={{ label: "Ir a El Tablón", onClick: () => {} }}>
            Aún no has rastreado ninguna misión.
          </BoardMemo>
        </Sample>
        <Sample app="ms" title="Tira" code="<BoardSlip />" note="La versión pequeña: una tira de papel con una línea, para «Lectura antigua» o «No está en el tablón»." col>
          <BoardSlip>Lectura antigua</BoardSlip>
          <BoardSlip action={{ label: "Volver al tablón", onClick: () => {} }}>No está en el tablón</BoardSlip>
        </Sample>
      </Section>
    </>
  )
}
