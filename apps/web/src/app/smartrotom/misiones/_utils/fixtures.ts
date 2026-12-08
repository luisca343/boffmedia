import type { IDialogue, QuestData } from "../_types"
import type { McUserData } from "@/services/mcef/mcefApi"
import { QuestStatus } from "@/types/misiones"

/**
 * Neutral `getMisiones`-shaped data for unit tests and the screenshot mocks:
 * every status, one-off and repeatable, with 0, 1 and 3 objectives, a locked
 * chain, a ready quest of each completion kind, givers in two dimensions and
 * one giver the player has never met.
 */

const req = (over: Partial<QuestData["requirements"]> = {}) => ({
  available: true,
  requiredQuests: [] as number[],
  requiredDialogs: [] as number[],
  requiredLevel: 0,
  requiredTime: 0,
  factionRequirements: [] as never[],
  scoreboardRequirements: [] as never[],
  ...over,
})

const obj = (n: number, done: number[]) =>
  Array.from({ length: n }, (_, i) => ({ name: `Objetivo ${i + 1}`, progress: done[i] ?? 0, total: 1 }))

let nextId = 1
function quest(over: Partial<QuestData> & Pick<QuestData, "name" | "status">): QuestData {
  const id = over.id ?? nextId++
  return {
    id,
    logText: `Texto de ${over.name}`,
    completeText: "Hecho.",
    repeatable: false,
    type: 0,
    nextQuest: -1,
    category: "Mundo",
    dialogId: 100,
    objectives: [],
    requirements: req(),
    rewards: [{ item: "pixelmon:potion", count: 2 }],
    ...over,
  }
}

const S = QuestStatus

export const FIXTURE_QUESTS: QuestData[] = [
  quest({ id: 1, name: "Vigente sin objetivos", status: S.ACTIVE }),
  quest({ id: 2, name: "Vigente con uno", status: S.ACTIVE, objectives: obj(1, [0]) }),
  quest({ id: 3, name: "Vigente con tres", status: S.ACTIVE, objectives: obj(3, [1, 0, 0]), dialogId: 101 }),
  quest({ id: 4, name: "Lista con el PNJ", status: S.ACTIVE, objectives: obj(1, [1]), completion: "Npc" }),
  quest({ id: 5, name: "Lista al instante", status: S.ACTIVE, objectives: obj(3, [1, 1, 1]), completion: "Instant" }),
  quest({ id: 6, name: "Disponible sin objetivos", status: S.AVAILABLE }),
  quest({ id: 7, name: "Disponible con uno", status: S.AVAILABLE, objectives: obj(1, [0]) }),
  quest({ id: 8, name: "Disponible con tres", status: S.AVAILABLE, objectives: obj(3, [0, 0, 0]) }),
  quest({ id: 9, name: "Sin empezar y abierta", status: S.NOT_STARTED, objectives: obj(1, [0]) }),
  quest({
    id: 10,
    name: "Sin empezar y cerrada",
    status: S.NOT_STARTED,
    requirements: req({ available: false, requiredLevel: 20 }),
  }),
  quest({
    id: 11,
    name: "Sellada por cadena",
    status: S.LOCKED,
    objectives: obj(1, [0]),
    requirements: req({ available: false, requiredQuests: [12], requiredDialogs: [103], requiredLevel: 5 }),
  }),
  quest({ id: 12, name: "Eslabón previo", status: S.ACTIVE, objectives: obj(1, [0]), nextQuest: 11 }),
  quest({ id: 13, name: "Completada sin objetivos", status: S.COMPLETED }),
  quest({ id: 14, name: "Completada con tres", status: S.COMPLETED, objectives: obj(3, [1, 1, 1]) }),
  quest({ id: 15, name: "Repetible disponible", status: S.AVAILABLE, repeatable: true, objectives: obj(1, [0]) }),
  quest({ id: 16, name: "Repetible completada", status: S.COMPLETED, repeatable: true, objectives: obj(1, [1]) }),
  quest({ id: 17, name: "Fallida con uno", status: S.FAILED, objectives: obj(1, [0]) }),
  quest({ id: 18, name: "Fallida con tres", status: S.FAILED, objectives: obj(3, [1, 0, 0]) }),
  quest({ id: 19, name: "Del Nether", status: S.ACTIVE, objectives: obj(1, [0]), dialogId: 102 }),
  quest({ id: 20, name: "Sin pnj conocido", status: S.AVAILABLE, objectives: obj(1, [0]), dialogId: 104 }),
]

const loc = (name: string, dialogId: number, x: number, z: number, world: string, uuid: string) => ({
  name,
  dialogId,
  skin: `skin-${uuid}`,
  x,
  y: 64,
  z,
  world,
  uuid,
})

const dialog = (id: number, text: string, questId: number, npcLocations: IDialogue["npcLocations"]) =>
  ({ id, text, questId, requirements: req(), npcLocations }) as unknown as IDialogue

export const FIXTURE_DIALOGS: IDialogue[] = [
  dialog(100, "Ven a verme cuando termines.", 1, [
    loc("Marta", 100, 860, 0, "minecraft:overworld", "u-marta"),
    loc("Marta", 100, 100, 100, "minecraft:overworld", "u-marta-2"),
  ]),
  dialog(101, "Necesito ayuda.", 3, [loc("Hugo", 101, -300, -400, "minecraft:overworld", "u-hugo")]),
  dialog(102, "Hace calor aquí.", 19, [loc("Brasa", 102, 50, 50, "minecraft:the_nether", "u-brasa")]),
  dialog(103, "", 0, [loc("Ines", 103, 0, 500, "minecraft:overworld", "u-ines")]),
  dialog(104, "", 20, []),
]

export const FIXTURE_USER_DATA_BASE: McUserData = {
  username: "Jugador",
  uuid: "00000000-0000-0000-0000-000000000001",
  world: "world",
  x: 0,
  y: 64,
  z: 0,
}

/** What the jar sends with the misiones-dimension branch. */
export const FIXTURE_USER_DATA: McUserData = { ...FIXTURE_USER_DATA_BASE, dimension: "minecraft:overworld" }

/** What an older jar sends: no `dimension`. */
export const FIXTURE_USER_DATA_LEGACY: McUserData = { ...FIXTURE_USER_DATA_BASE }

export const FIXTURE_MISIONES = {
  quests: FIXTURE_QUESTS,
  categories: { Mundo: FIXTURE_QUESTS.map((q) => q.id) } as Record<string, number[]>,
  dialogs: FIXTURE_DIALOGS,
  npcs: [],
}
