"use client"

import * as React from "react"
import type { CSSProperties } from "react"
import { Sample, Section } from "../showcase-shared"
import "../../../chatapp/chatapp.css"
import { Ic, PlayerAv } from "../../../chatapp/_components/ui"
import { ChatRow } from "../../../chatapp/_components/inbox/ChatRow"
import { CHAT_TYPE, type ChatVM } from "../../../chatapp/_types/view"
import { INKS, resolveInk, type ChatSkin } from "../../../chatapp/_utils/inks"

export const ME = "069a79f4-44e9-4726-a5be-fca90e38aaf5"
export const MARTA = "853c80ef-3c37-49fd-aa49-938b674adae6"
export const IKER = "61699b2e-d327-4a01-9f1e-0ea8c3f06bc6"

// Timestamps without a timezone designator parse as LOCAL time, so the server and the client render
// the same string and the showcase hydrates without a mismatch.
export const at = (hhmm: string) => `2026-07-12T${hhmm}:00`

type Mode = "light" | "dark"
const SKINS: readonly ChatSkin[] = ["clasico", "puerto"]
const MODES: readonly Mode[] = ["light", "dark"]

/**
 * The real ChatApp root, drawn at a fixed size. Every rule in chatapp.css is scoped under `.ca`, and the
 * root must carry data-skin plus the three inline ink variables, exactly as ChatApp.tsx writes them.
 * The real root is a size container with a viewport-derived height, which would collapse a specimen,
 * so the showcase gives it an explicit box and drops the containment.
 */
export function CaRoot({
  skin,
  mode,
  inkId = null,
  height,
  children,
}: {
  skin: ChatSkin
  mode: Mode
  inkId?: string | null
  height?: string
  children: React.ReactNode
}) {
  const style = {
    ...resolveInk(skin, inkId, mode),
    height: height ?? "auto",
    containerType: "normal",
  } as CSSProperties
  return (
    <div className="ca" data-skin={skin} data-theme={mode === "dark" ? "noche" : undefined} style={style}>
      {children}
    </div>
  )
}

/** Every skin x theme, four roots on a grid; `render` draws the specimen inside each. */
export function SkinGrid({ height, render }: { height?: string; render: (skin: ChatSkin, mode: Mode) => React.ReactNode }) {
  return (
    <div className="grid w-full grid-cols-1 xl:grid-cols-2">
      {SKINS.flatMap((skin) =>
        MODES.map((mode) => (
          <div key={`${skin}-${mode}`} className="min-w-0">
            <div className="border-b border-solid border-sr-line px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-sr-txt-muted">
              data-skin=&quot;{skin}&quot; · {mode === "dark" ? "noche" : "claro"}
            </div>
            <CaRoot skin={skin} mode={mode} height={height}>
              {render(skin, mode)}
            </CaRoot>
          </div>
        )),
      )}
    </div>
  )
}

const DEMO_ROWS: ChatVM[] = [
  {
    id: 1,
    name: "Marta",
    type: CHAT_TYPE.DIRECT,
    image: "",
    unread: 2,
    members: [
      { uuid: ME, username: "Luisca" },
      { uuid: MARTA, username: "Marta" },
    ],
    messages: [{ id: 1, uuid: MARTA, chatId: 1, type: "text", content: "Voy para el lago", createdAt: at("21:31") }],
  },
  {
    id: 2,
    name: "Equipo Wingull",
    type: CHAT_TYPE.GROUP,
    image: "",
    unread: 0,
    pinned: true,
    members: [
      { uuid: ME, username: "Luisca" },
      { uuid: MARTA, username: "Marta" },
      { uuid: IKER, username: "Iker" },
    ],
    messages: [{ id: 2, uuid: IKER, chatId: 2, type: "text", content: "Llevo la pólvora de la raid", createdAt: at("20:58") }],
  },
]

const noop = () => {}

export function CaBasesChapter() {
  return (
    <>
      <Section
        id="ca-estilos"
        kicker="ChatApp"
        title="Estilos y temas"
        lead="ChatApp tiene dos estilos, Clásico y Puerto, y cada uno en claro y en noche. Todo cuelga de una raíz .ca que lleva data-skin, data-theme y la tinta como variables en línea; sin esa raíz ninguna regla de chatapp.css se aplica."
      >
        <Sample
          app="ca"
          title="Estilo por tema"
          code='.ca[data-skin] · [data-theme="noche"]'
          padded={false}
          canvas={false}
          note={
            <>
              Las cuatro raíces son la real: mismos tokens, mismas filas y burbujas. Cambiar de estilo cambia el papel y
              la forma; el tema invierte la rampa neutra.
            </>
          }
        >
          <SkinGrid
            render={() => (
              <div className="flex w-full flex-col gap-3 p-3">
                <div className="overflow-hidden rounded-[12px] border border-solid" style={{ borderColor: "var(--line)" }}>
                  {DEMO_ROWS.map((chat, i) => (
                    <ChatRow
                      key={chat.id}
                      chat={chat}
                      myUuid={ME}
                      active={i === 0}
                      typing={false}
                      onOpen={noop}
                      onTogglePin={noop}
                      onToggleMute={noop}
                      onMarkRead={noop}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn pri">
                    Enviar
                  </button>
                  <button type="button" className="btn">
                    Cancelar
                  </button>
                  <button type="button" className="chip" aria-pressed="true">
                    Grupos
                  </button>
                  <button type="button" className="chip">
                    Directos
                  </button>
                </div>
              </div>
            )}
          />
        </Sample>
      </Section>

      <Section
        id="ca-tintas"
        kicker="ChatApp"
        title="Tintas"
        lead="La tinta es el único color de marca: rellena los botones y tiñe el foco, los enlaces y la burbuja propia. Seis tintas, cada una con su versión de texto y de burbuja para noche; resolveInk() escribe las tres variables en la raíz."
      >
        <Sample
          app="ca"
          title="Seis tintas"
          code="--ink · --ink-t · --me"
          padded={false}
          canvas={false}
          note={
            <>
              Cada celda es una raíz con su tinta. El botón usa <code>--ink</code> en ambos temas; el texto de acento y el
              foco usan <code>--ink-t</code>, que en noche se aclara.
            </>
          }
        >
          <div className="grid w-full grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {MODES.flatMap((mode) =>
              INKS.map((ink) => (
                <CaRoot key={`${mode}-${ink.id}`} skin="clasico" mode={mode} inkId={ink.id}>
                  <div className="flex w-full flex-col gap-2 p-3">
                    <span className="text-[0.75rem] font-semibold" style={{ color: "var(--ink-t)" }}>
                      {ink.name} · {mode === "dark" ? "noche" : "claro"}
                    </span>
                    <span
                      className="self-end rounded-[10px] px-2.5 py-1.5 text-[0.875rem]"
                      style={{ background: "var(--me)", color: "var(--txt)" }}
                    >
                      Voy de camino
                    </span>
                    <div className="flex items-center gap-2">
                      <button type="button" className="btn pri sm">
                        Enviar
                      </button>
                      <button type="button" className="chip" aria-pressed="true">
                        Grupos
                      </button>
                    </div>
                  </div>
                </CaRoot>
              )),
            )}
          </div>
        </Sample>
      </Section>

      <Section
        id="ca-primitivas"
        kicker="ChatApp"
        title="Piezas base"
        lead="Botones, chips, contador, avatares e iconos: las piezas que comparten todas las pantallas. Son clases de chatapp.css, no componentes con props."
      >
        <Sample
          app="ca"
          title="Botones, chips y contador"
          code=".btn · .btn.pri · .btn.bad · .chip · .count"
          padded={false}
          canvas={false}
        >
          <SkinGrid
            render={() => (
              <div className="flex w-full flex-col gap-3 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn pri">
                    Principal
                  </button>
                  <button type="button" className="btn">
                    Secundario
                  </button>
                  <button type="button" className="btn bad">
                    Peligro
                  </button>
                  <button type="button" className="btn sm">
                    Pequeño
                  </button>
                  <button type="button" className="btn" disabled>
                    Desactivado
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="chip" aria-pressed="true">
                    Todos
                  </button>
                  <button type="button" className="chip">
                    Sin leer
                  </button>
                  <span className="count">7</span>
                </div>
              </div>
            )}
          />
        </Sample>

        <Sample
          app="ca"
          title="Avatares e iconos"
          code="PlayerAv · Ic"
          padded={false}
          canvas={false}
          note="Los iconos los dimensiona la clase .ic (s = 16 px, xs = 13 px) y heredan el color del texto."
        >
          <SkinGrid
            render={() => (
              <div className="flex w-full flex-wrap items-center gap-3 p-3">
                <PlayerAv uuid={MARTA} size="s36" live={false} name="Marta" />
                <PlayerAv uuid={IKER} size="s28" live={false} name="Iker" />
                <PlayerAv uuid={ME} size="s20" live={false} name="Luisca" />
                {(["send", "smile", "pin", "belloff", "check", "checks", "clock", "warning"] as const).map((n) => (
                  <Ic key={n} name={n} className="s" />
                ))}
              </div>
            )}
          />
        </Sample>
      </Section>
    </>
  )
}
