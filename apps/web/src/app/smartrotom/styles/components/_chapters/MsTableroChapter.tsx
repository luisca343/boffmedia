"use client"

import * as React from "react"
import { QuestPaper } from "@/app/smartrotom/misiones/_components/QuestPaper"
import { RewardCard } from "@/app/smartrotom/misiones/_components/RewardCard"
import { SatchelSlot } from "@/app/smartrotom/misiones/_components/SatchelSlot"
import { TrackedQuestPaper } from "@/app/smartrotom/misiones/_components/TrackedQuestPaper"
import { buildSatchel } from "@/app/smartrotom/misiones/_utils/items"
import { Sample, Section } from "../showcase-shared"
import { QuestSheet } from "@/app/smartrotom/misiones/_components/QuestSheet"
import { BoardProvider } from "@/app/smartrotom/misiones/_hooks/useBoard"
import { MS_GIVERS, MS_NPCS, MS_PAPER_TYPES, MS_QUESTS, msPaperQuest } from "./ms-demo"

// Las piezas del tablón, con datos con la MISMA forma que devuelve la API de
// misiones — ni un campo de más: no hay xp, ni rareza, ni nivel de jugador que
// enseñar, porque el juego no los tiene.
const [ACTIVE_QUEST, AVAILABLE_QUEST, COMPLETED_QUEST] = MS_QUESTS
const SATCHEL = buildSatchel(MS_QUESTS)

// What the board adds when it knows the player is in game: the giver's world, the distance, what a sealed paper waits on.
const PAPER_CONTEXT = { world: "minecraft:overworld", distance: 340, requires: { kind: "quest", name: "Cuaderno del sótano" } } as const

// A sample event: it closes two days and four hours after the instant the sample is read at, so the label is stable.
const EVENT_NOW = Date.parse("2026-12-06T08:00:00.000Z")
const EVENT_SAMPLE = { title: "Festival de Invierno", closesAt: "2026-12-08T12:00:00.000Z" }

const npcOf = (quest: (typeof MS_QUESTS)[number]) => MS_NPCS.find((npc) => npc.dialogId === quest.dialogId)

export function MsTableroChapter() {
  return (
    <>
      <Section
        id="ms-papeles"
        kicker="Misiones · ms-*"
        title="Papeles"
        lead="Un encargo es una hoja clavada al corcho. El sello dice en qué estado está y el tipo de papel sale de los datos del encargo (doce papeles, ver Membretes)."
      >
        <Sample
          app="ms"
          title="Clavada en En ruta"
          code="<QuestPaper tracked />"
          note="Sólo lleva datos que el juego sí tiene: el sello, el nivel requerido y los sprites reales de la recompensa. La chincheta dorada marca la que sigues. Los doce papeles están en Membretes."
          canvas={false}
        >
          <div className="ms-cork font-ms text-ms-ink-1 antialiased grid w-full grid-cols-1 gap-6 p-6 md:grid-cols-2">
            <QuestPaper quest={ACTIVE_QUEST} giver={npcOf(ACTIVE_QUEST)} tracked onOpen={() => {}} />
            <QuestPaper quest={AVAILABLE_QUEST} giver={npcOf(AVAILABLE_QUEST)} onOpen={() => {}} />
          </div>
        </Sample>

        <Sample
          app="ms"
          title="Misión rastreada"
          code="<TrackedQuestPaper />"
          note="La pieza central de En ruta. «Rastrear» es una elección local: el juego no guarda ninguna misión rastreada. La tira del pie dice hacia dónde andar."
          canvas={false}
        >
          <div className="ms-cork font-ms text-ms-ink-1 antialiased grid w-full grid-cols-1 gap-6 p-6 md:grid-cols-2">
            <TrackedQuestPaper quest={ACTIVE_QUEST} giver={npcOf(ACTIVE_QUEST)} route={{ blocks: 42, dir: "NE" }} />
            <TrackedQuestPaper quest={ACTIVE_QUEST} giver={npcOf(ACTIVE_QUEST)} route={{ world: "minecraft:the_nether" }} />
          </div>
        </Sample>
      </Section>

      <Section
        id="ms-membretes"
        kicker="Misiones · ms-*"
        title="Membretes"
        lead="Cada papel que escribe un NPC con membrete lleva su papelería: el tinte del papel, el membrete impreso en la cabecera con su doble filete, y el color del sello sobre una pieza propia de ese papel. El tipo de papel no cambia nunca; quien no tiene membrete escribe en papel liso."
      >
        {MS_GIVERS.map((giver, gi) => (
          <Sample
            key={giver.key}
            app="ms"
            title={giver.label}
            code="<QuestPaper />"
            note={
              giver.key === "none"
                ? "Sin fila en la tabla de papelería: el papel liso de cada tipo, igual que antes del membrete."
                : "El color del sello va en una pieza propia de cada papel: la oreja de la carta, el margen de la ficha y del libro, la línea de corte de la tira, el rayado del bloc, el lacre del sobre y de las notas rosa, viejas, fallidas y de la medalla. El papel sin descubrir no lleva membrete."
            }
            canvas={false}
          >
            <div className="ms-cork font-ms text-ms-ink-1 antialiased grid w-full grid-cols-1 items-start gap-x-6 gap-y-8 p-6 md:grid-cols-3 lg:grid-cols-4">
              {MS_PAPER_TYPES.map((type, ti) => {
                const quest = msPaperQuest(type, giver.dialogId, 900 + gi * 10 + ti)
                return (
                  <QuestPaper
                    key={type}
                    quest={quest}
                    giver={npcOf(quest)}
                    missing={type === "envelope" ? 1 : type === "medal" ? 3 : 0}
                    variant={type === "unknown" ? "unknown" : undefined}
                    step={type === "unknown" ? { index: 5, total: 5 } : undefined}
                    context={PAPER_CONTEXT}
                    onOpen={() => {}}
                  />
                )
              })}
            </div>
          </Sample>
        ))}

        <Sample
          app="ms"
          title="Papel de En ruta"
          code="<TrackedQuestPaper />"
          note="La misma papelería sobre el papel clavado en En ruta: ficha del Guardián, ficha del Acreedor y la ficha lisa."
          canvas={false}
        >
          <div className="ms-cork font-ms text-ms-ink-1 antialiased grid w-full grid-cols-1 gap-6 p-6 md:grid-cols-3">
            {MS_GIVERS.map((giver, gi) => {
              const quest = msPaperQuest("checklist", giver.dialogId, 950 + gi)
              return <TrackedQuestPaper key={giver.key} quest={quest} giver={npcOf(quest)} route={{ blocks: 42, dir: "NE" }} />
            })}
          </div>
        </Sample>

        <Sample
          app="ms"
          title="Papeles de evento"
          code="<QuestPaper event={...} now={...} />"
          note="Mientras un evento está abierto, sus misiones llevan la banda morada con su nombre y «Evento · tiempo restante». El papel de debajo no cambia: la tira cede su banda de «Repetible» al evento, y la ficha del Guardián lleva el membrete debajo de la banda."
          canvas={false}
        >
          <div className="ms-cork font-ms text-ms-ink-1 antialiased grid w-full grid-cols-1 items-start gap-x-6 gap-y-8 p-6 md:grid-cols-3">
            {(
              [
                ["strip", 4, 970],
                ["checklist", 4, 971],
                ["letter", 100, 972],
              ] as const
            ).map(([type, dialogId, id]) => {
              const quest = msPaperQuest(type, dialogId, id)
              return (
                <QuestPaper
                  key={type}
                  quest={quest}
                  giver={npcOf(quest)}
                  context={PAPER_CONTEXT}
                  event={EVENT_SAMPLE}
                  now={EVENT_NOW}
                  onOpen={() => {}}
                />
              )
            })}
          </div>
        </Sample>

        <Sample
          app="ms"
          title="Carta abierta"
          code="<QuestSheet />"
          note="La carta del encargo: el membrete va en la cabecera con el lacre sobre el filete. Sin membrete, la carta lisa."
          canvas={false}
        >
          <BoardProvider>
            <div className="ms-cork font-ms text-ms-ink-1 antialiased grid w-full grid-cols-1 gap-8 p-6">
              {MS_GIVERS.map((giver, gi) => (
                <article key={giver.key} aria-label={giver.label} className="ms-carta !w-full">
                  <QuestSheet quest={msPaperQuest("checklist", giver.dialogId, 960 + gi)} titleAs="h2" />
                </article>
              ))}
            </div>
          </BoardProvider>
        </Sample>
      </Section>

      <Section
        id="ms-botin"
        kicker="Misiones · ms-*"
        title="Botín"
        lead="Una recompensa es un id de objeto y una cantidad. No hay rareza en la API, así que no hay estrellas, ni aro de color, ni brillo: sólo el sprite real del juego."
      >
        <Sample app="ms" title="Recompensa" code="<RewardCard />" grid>
          {(ACTIVE_QUEST.rewards ?? []).map((reward) => (
            <RewardCard key={reward.item} reward={reward} />
          ))}
        </Sample>
        <Sample app="ms" title="Hueco de mochila" code="<SatchelSlot />" note="Lo no obtenido guarda el misterio: gris y con una interrogación.">
          {SATCHEL.slice(0, 5).map((item) => (
            <div key={item.item} className="w-[6rem]">
              <SatchelSlot item={item} />
            </div>
          ))}
        </Sample>
      </Section>

      <Section
        id="ms-superficie"
        kicker="Misiones · ms-*"
        title="Superficie"
        lead="El tablón no es un fondo plano: el corcho cuelga dentro de un marco de madera y los papeles se clavan encima. Son las cajas que envuelven al resto de piezas."
      >
        <Sample
          app="ms"
          title="Corcho enmarcado"
          code=".ms-board-frame > .ms-cork"
          note="El marco de madera envuelve el corcho, igual que en el tablón real."
          padded={false}
        >
          <div className="p-[1.625rem]">
            <div className="ms-board-frame">
              <div className="ms-cork font-ms text-ms-ink-1 antialiased grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
                <QuestPaper quest={AVAILABLE_QUEST} giver={npcOf(AVAILABLE_QUEST)} onOpen={() => {}} />
                <QuestPaper quest={COMPLETED_QUEST} giver={npcOf(COMPLETED_QUEST)} onOpen={() => {}} />
              </div>
            </div>
          </div>
        </Sample>
        <Sample app="ms" title="Madera del letrero" code=".ms-wood" note="Los tablones de la barra lateral y del móvil: texto dorado sobre madera." canvas={false}>
          <div className="ms-wood flex h-[8.75rem] w-[10rem] items-center justify-center p-3 text-center font-ms-uppercase text-[0.6875rem] uppercase tracking-[.16em]">
            El Tablón
          </div>
        </Sample>
      </Section>
    </>
  )
}
