"use client"

import * as React from "react"
import { Sample, Section } from "../showcase-shared"
import { ChatRow } from "../../../chatapp/_components/inbox/ChatRow"
import { Composer } from "../../../chatapp/_components/composer/Composer"
import { CallRow, Message } from "../../../chatapp/_components/conversation/Message"
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../../../chatapp/_types/view"
import { runs } from "../../../chatapp/_utils/thread"
import { CaRoot, IKER, ME, MARTA, SkinGrid, at } from "./CaBasesChapter"

const noop = () => {}

function row(m: Partial<MsgVM> & Pick<MsgVM, "id" | "uuid" | "type" | "content" | "createdAt">): MsgVM {
  return { chatId: 1, reactions: [], readBy: [], status: "sent", ...m }
}

const WAYPOINT = JSON.stringify({
  name: "Base del lago",
  x: -118,
  y: 71,
  z: 402,
  dimension: "Overworld",
  color: "#00a884",
})

const DOCUMENT = JSON.stringify({
  documentId: 12,
  title: "Ruta de farmeo — semana 3",
  content: "Mina profunda → aldea → templo del desierto. Volver antes del amanecer.",
})

const VIDEO = JSON.stringify({
  videoId: "dQw4w9WgXcQ",
  url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  title: "Cómo montar una granja de hierro",
})

const IMAGE = JSON.stringify({
  imageUrl: "/smartrotom/img/apps/chatapp.webp",
  meta: {
    id: "cap-01",
    timestamp: 0,
    caption: "Mirad lo que ha salido del lago",
    location: {
      playerPosition: { x: -118.4, y: 71, z: 402.2 },
      lookingAt: { x: -120, y: 70, z: 405, block: "minecraft:oak_log" },
    },
    entities: [
      { type: "pokemon", species: "Lapras", dex: 131, form: "Shiny", palette: "", distance: 12, coverage: 38, position: { x: 0, y: 0, z: 0 } },
      { type: "npc", name: "Aldeano herrero", distance: 6, coverage: 11, position: { x: 0, y: 0, z: 0 } },
    ],
  },
})


const TEXTS: MsgVM[] = [
  row({ id: 1, uuid: MARTA, type: "text", content: "¿Seguimos con la base del lago esta noche?", createdAt: at("21:02") }),
  row({ id: 2, uuid: MARTA, type: "text", content: "Tengo material de sobra para el techo", createdAt: at("21:02") }),
  row({ id: 3, uuid: ME, type: "text", content: "Sí, entro en 10 minutos", createdAt: at("21:04"), status: "read", readBy: [MARTA] }),
  row({ id: 4, uuid: ME, type: "text", content: "Llevo la madera oscura", createdAt: at("21:04"), status: "delivered" }),
  row({
    id: 5,
    uuid: IKER,
    type: "text",
    content: "Yo me traigo la pólvora que sobró de la raid",
    createdAt: at("21:06"),
    reactions: [
      { emoji: "👍", by: [ME, MARTA] },
      { emoji: "🎉", by: [MARTA] },
    ],
  }),
]

const SENDS: MsgVM[] = [
  row({ id: null, clientKey: "tmp:1", uuid: ME, type: "text", content: "Enviando — reloj", createdAt: at("21:10"), send: "sending" }),
  row({ id: null, clientKey: "tmp:2", uuid: ME, type: "text", content: "Sin conexión — en cola", createdAt: at("21:10"), send: "queued" }),
  row({ id: null, clientKey: "tmp:3", uuid: ME, type: "text", content: "No se pudo enviar", createdAt: at("21:11"), send: "failed" }),
  row({ id: 12, uuid: ME, type: "text", content: "Entregado — doble tick", createdAt: at("21:12"), status: "delivered" }),
  row({ id: 13, uuid: ME, type: "text", content: "Visto", createdAt: at("21:13"), status: "read", readBy: [MARTA] }),
]

const CARDS: MsgVM[] = [
  row({ id: 31, uuid: MARTA, type: "image", content: IMAGE, createdAt: at("12:01") }),
  row({ id: 32, uuid: ME, type: "waypoint", content: WAYPOINT, createdAt: at("12:04"), status: "read" }),
  row({ id: 33, uuid: MARTA, type: "document", content: DOCUMENT, createdAt: at("12:09") }),
  row({ id: 34, uuid: MARTA, type: "video", content: VIDEO, createdAt: at("12:12") }),
  row({ id: 35, uuid: ME, type: "sticker", content: "/smartrotom/img/apps/chatapp/stickers/pikachu_chill.webp", createdAt: at("12:14") }),
  row({ id: 36, uuid: ME, type: "emoji", content: "🎉", createdAt: at("12:15") }),
  row({ id: 42, uuid: MARTA, type: "call", content: JSON.stringify({ duration: 184 }), createdAt: at("12:20") }),
]

const MEMBERS = [
  { uuid: ME, username: "Luisca" },
  { uuid: MARTA, username: "Marta" },
  { uuid: IKER, username: "Iker" },
]

const GROUP: ChatVM = { id: 1, name: "Equipo Wingull", type: CHAT_TYPE.GROUP, image: "", unread: 0, members: MEMBERS, messages: [] }

function chat(over: Partial<ChatVM> & Pick<ChatVM, "id" | "name" | "type"> & { last: MsgVM }): ChatVM {
  const { last, ...rest } = over
  return { image: "", unread: 0, members: MEMBERS, messages: [{ ...last, id: last.id ?? 0, chatId: over.id }], ...rest }
}

const CHATS: { chat: ChatVM; active?: boolean; typing?: boolean }[] = [
  { chat: chat({ id: 2, name: "Marta", type: CHAT_TYPE.DIRECT, last: TEXTS[0] }), active: true },
  { chat: chat({ id: 3, name: "Equipo Wingull", type: CHAT_TYPE.GROUP, unread: 4, last: CARDS[0] }) },
  { chat: chat({ id: 4, name: "Iker", type: CHAT_TYPE.DIRECT, last: CARDS[1] }), typing: true },
  { chat: chat({ id: 5, name: "Servidor · General", type: CHAT_TYPE.PUBLIC, muted: true, pinned: true, last: TEXTS[4] }) },
  { chat: chat({ id: 6, name: "Mensajes guardados", type: CHAT_TYPE.SAVED, last: CARDS[2] }) },
]

/** A thread drawn with the real Message (and CallRow), grouped by the real runs(). */
function Thread({ items }: { items: MsgVM[] }) {
  const pos = runs(items)
  return (
    <div className="msgs scroll">
      <div className="col">
        {items.map((r, i) =>
          r.type === "call" ? (
            <CallRow key={r.id ?? r.clientKey} row={r} myUuid={ME} outOfGame={false} onCall={noop} />
          ) : (
            <Message
              key={r.id ?? r.clientKey}
              row={r}
              pos={pos[i]}
              chat={GROUP}
              myUuid={ME}
              highlighted={false}
              menuUp
              seen={null}
              outOfGame={false}
              onReact={noop}
              onAnswer={noop}
              onDelete={noop}
              onReply={noop}
              onEdit={noop}
              onReport={noop}
              onJump={noop}
              onRetry={noop}
              onDiscard={noop}
              onViewCapture={noop}
              onFlash={noop}
            />
          ),
        )}
      </div>
    </div>
  )
}

export function CaMensajeriaChapter() {
  return (
    <>
      <Section
        id="ca-burbujas"
        kicker="ChatApp"
        title="Mensajes"
        lead="Message dibuja una burbuja o una tarjeta según el tipo, agrupa las rachas del mismo autor con runs() y marca el estado de envío en la propia burbuja: reloj, un tick, doble tick o visto."
      >
        <Sample
          app="ca"
          title="Rachas y reacciones"
          code="Message · runs()"
          padded={false}
          canvas={false}
          note="En grupos el nombre va en el primero de la racha y el avatar en el último. Las reacciones propias se marcan con la tinta."
        >
          <SkinGrid height="26rem" render={() => <Thread items={TEXTS} />} />
        </Sample>

        <Sample
          app="ca"
          title="Estados de envío"
          code="send: sending | queued | failed · status"
          padded={false}
          canvas={false}
          note="Un mensaje fallido ofrece Reintentar y Descartar; el resto de estados solo cambian el icono junto a la hora."
        >
          <SkinGrid height="22rem" render={() => <Thread items={SENDS} />} />
        </Sample>

        <Sample
          app="ca"
          title="Tarjetas"
          code="image · waypoint · document · video · sticker · emoji · call"
          padded={false}
          canvas={false}
          note="El contenido viaja como JSON en content y lo parsea _utils/messageContent.ts. Las imágenes de ejemplo son datos de demostración."
        >
          <SkinGrid height="44rem" render={() => <Thread items={CARDS} />} />
        </Sample>
      </Section>

      <Section
        id="ca-contactos"
        kicker="ChatApp"
        title="Fila de chat"
        lead="Una fila de la bandeja resume un chat entero: quién, cuándo, qué fue lo último y en qué estado está — activo, sin leer, silenciado, fijado o escribiendo."
      >
        <Sample app="ca" title="ChatRow" code="active · typing · pinned · muted · unread" padded={false} canvas={false}>
          <SkinGrid
            render={() => (
              <div className="w-full">
                {CHATS.map((c) => (
                  <ChatRow
                    key={c.chat.id}
                    chat={c.chat}
                    myUuid={ME}
                    active={!!c.active}
                    typing={!!c.typing}
                    onOpen={noop}
                    onTogglePin={noop}
                    onToggleMute={noop}
                    onMarkRead={noop}
                  />
                ))}
              </div>
            )}
          />
        </Sample>
      </Section>

      <Section
        id="ca-redactor"
        kicker="ChatApp"
        title="Redactor"
        lead="El dock: campo de texto de una a cinco filas, menú + (Captura, Lugar, Nota), bandeja de emojis y stickers, y enviar."
      >
        <Sample
          app="ca"
          title="Composer"
          code="chat · myUuid · username · onSend"
          padded={false}
          canvas={false}
          note="Las bandejas se abren dentro del dock, encima del campo. En el catálogo el envío es inerte."
        >
          <SkinGrid
            render={() => (
              <div className="conv w-full">
                <div style={{ height: "10rem" }} />
                <Composer chat={GROUP} myUuid={ME} username="Luisca" onSend={noop} reply={null} onCancelReply={noop} editing={null} onCancelEdit={noop} onEdit={noop} onMoneySent={noop} />
              </div>
            )}
          />
        </Sample>
      </Section>
    </>
  )
}
