"use client"

import * as React from "react"
import { QuestPaper } from "@/app/smartrotom/misiones/_components/QuestPaper"
import { RewardCard } from "@/app/smartrotom/misiones/_components/RewardCard"
import { SatchelSlot } from "@/app/smartrotom/misiones/_components/SatchelSlot"
import { TrackedQuestPaper } from "@/app/smartrotom/misiones/_components/TrackedQuestPaper"
import { buildSatchel } from "@/app/smartrotom/misiones/_utils/items"
import { Sample, Section } from "../showcase-shared"
import { MS_NPCS, MS_QUESTS } from "./ms-demo"

// Las piezas del tablón, con datos con la MISMA forma que devuelve la API de
// misiones — ni un campo de más: no hay xp, ni rareza, ni nivel de jugador que
// enseñar, porque el juego no los tiene.
const [ACTIVE_QUEST, AVAILABLE_QUEST, COMPLETED_QUEST, REPEATABLE_QUEST, LOCKED_QUEST, FAILED_QUEST] = MS_QUESTS
const SATCHEL = buildSatchel(MS_QUESTS)

const npcOf = (quest: (typeof MS_QUESTS)[number]) => MS_NPCS.find((npc) => npc.dialogId === quest.dialogId)

export function MsTableroChapter() {
  return (
    <>
      <Section
        id="ms-papeles"
        kicker="Misiones · ms-*"
        title="Papeles"
        lead="Un encargo es una hoja clavada al corcho. El sello dice en qué estado está y el tipo de papel dice qué clase de encargo es: carta, ficha, tira, sobre cerrado o papel viejo."
      >
        <Sample
          app="ms"
          title="Papel de misión"
          code="<QuestPaper />"
          note="Sólo lleva datos que el juego sí tiene: el sello, el nivel requerido y los sprites reales de la recompensa. No hay XP ni tipo de misión. La chincheta dorada marca la que sigues."
          canvas={false}
        >
          <div className="ms-cork grid w-full grid-cols-1 gap-6 p-6 md:grid-cols-2">
            <QuestPaper quest={ACTIVE_QUEST} giver={npcOf(ACTIVE_QUEST)} tracked onOpen={() => {}} />
            <QuestPaper quest={AVAILABLE_QUEST} giver={npcOf(AVAILABLE_QUEST)} onOpen={() => {}} />
            <QuestPaper quest={REPEATABLE_QUEST} giver={npcOf(REPEATABLE_QUEST)} onOpen={() => {}} />
            <QuestPaper quest={LOCKED_QUEST} giver={npcOf(LOCKED_QUEST)} missing={1} onOpen={() => {}} />
            <QuestPaper quest={COMPLETED_QUEST} giver={npcOf(COMPLETED_QUEST)} onOpen={() => {}} />
            <QuestPaper quest={FAILED_QUEST} giver={npcOf(FAILED_QUEST)} onOpen={() => {}} />
          </div>
        </Sample>

        <Sample
          app="ms"
          title="Misión rastreada"
          code="<TrackedQuestPaper />"
          note="La pieza central de En ruta. «Rastrear» es una elección local: el juego no guarda ninguna misión rastreada. La tira del pie dice hacia dónde andar."
          canvas={false}
        >
          <div className="ms-cork grid w-full grid-cols-1 gap-6 p-6 md:grid-cols-2">
            <TrackedQuestPaper quest={ACTIVE_QUEST} giver={npcOf(ACTIVE_QUEST)} route={{ blocks: 42, dir: "NE" }} />
            <TrackedQuestPaper quest={ACTIVE_QUEST} giver={npcOf(ACTIVE_QUEST)} route={{ world: "minecraft:the_nether" }} />
          </div>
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
              <div className="ms-cork grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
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
