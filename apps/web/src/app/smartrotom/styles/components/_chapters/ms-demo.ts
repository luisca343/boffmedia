import type { NPC, QuestData } from "@/app/smartrotom/misiones/_types"
import { QuestStatus } from "@/types/misiones"

/**
 * Specimen fixtures for the Misiones chapters. Shaped EXACTLY like the real
 * `QuestData` / `NPC` / `IDialogue` the quest API returns — same fields, no more:
 * there is no xp, no rarity and no player level to demo, because the game does
 * not have them (see docs/smartrotom/deferred/README.md).
 */

const requirements = (level = 0, requiredQuests: number[] = []) => ({
  available: true,
  requiredQuests,
  requiredDialogs: [],
  requiredLevel: level,
  requiredTime: 0,
  factionRequirements: [],
  scoreboardRequirements: [],
})

export const MS_NPCS: NPC[] = [
  { name: "Prof. Oak", skin: "oak", dialogId: 100 },
  { name: "Brock", skin: "brock", dialogId: 101 },
  { name: "El Guardián", skin: "oak", dialogId: 4 },
  { name: "El Acreedor", skin: "brock", dialogId: 8 },
]

export const MS_QUESTS: QuestData[] = [
  {
    id: 2,
    name: "Capturar tu primer Pokémon salvaje",
    logText:
      "Usa las Poké Ball que te dio el Prof. Oak para capturar a un Pokémon salvaje. Cruza al norte hacia la Ruta 1 y debilita al objetivo antes de lanzar.",
    completeText: "Has capturado tu primer Pokémon.",
    repeatable: false,
    type: 0,
    nextQuest: 3,
    category: "Pueblo Paleta",
    status: QuestStatus.ACTIVE,
    dialogId: 100,
    objectives: [
      { name: "poke_ball: Equipar Poké Ball", progress: 1, total: 1 },
      { name: "Capturar un Pokémon salvaje", progress: 0, total: 1 },
    ],
    requirements: requirements(2),
    rewards: [
      { item: "pixelmon:poke_ball", count: 5 },
      { item: "pixelmon:potion", count: 3 },
    ],
  },
  {
    id: 3,
    name: "Entregar el informe de la Ruta 1",
    logText: "Registra al menos 5 especies en la Ruta 1 y vuelve con el Prof. Oak para entregar tu reporte.",
    completeText: "El Prof. Oak archiva tu informe.",
    repeatable: false,
    type: 0,
    nextQuest: 0,
    category: "Pueblo Paleta",
    status: QuestStatus.AVAILABLE,
    dialogId: 100,
    objectives: [{ name: "Registrar especies en la Pokédex", progress: 2, total: 5 }],
    requirements: requirements(3, [2]),
    rewards: [{ item: "pixelmon:running_shoes", count: 1 }],
  },
  {
    id: 11,
    name: "La medalla Roca",
    logText: "Brock te reta a un combate de tipo Roca. Demuestra que mereces la Medalla Roca.",
    completeText: "La Medalla Roca es tuya.",
    repeatable: false,
    type: 0,
    nextQuest: 0,
    category: "Ciudad Plateada",
    status: QuestStatus.COMPLETED,
    dialogId: 101,
    objectives: [{ name: "Derrotar a Brock", progress: 1, total: 1 }],
    requirements: requirements(5),
    rewards: [{ item: "pixelmon:boulder_badge", count: 1 }],
  },
  {
    id: 12,
    name: "Reparto de Pociones",
    logText: "Lleva las Pociones del día al Centro Pokémon antes de que cierre.",
    completeText: "Las Pociones llegaron a tiempo.",
    repeatable: true,
    type: 0,
    nextQuest: 0,
    category: "Ciudad Plateada",
    status: QuestStatus.AVAILABLE,
    dialogId: 101,
    objectives: [{ name: "Entregar Pociones", progress: 0, total: 3 }],
    requirements: requirements(5),
    rewards: [{ item: "pixelmon:potion", count: 2 }],
  },
  {
    id: 20,
    name: "El sello de Ciudad Celeste",
    logText: "Una carta cerrada que sólo se abre cuando la Medalla Roca ya es tuya.",
    completeText: "El sello se rompe.",
    repeatable: false,
    type: 0,
    nextQuest: 0,
    category: "Ciudad Celeste",
    status: QuestStatus.LOCKED,
    dialogId: 101,
    objectives: [{ name: "Llegar a Ciudad Celeste", progress: 0, total: 1 }],
    requirements: { ...requirements(8, [11]), available: false },
    rewards: [{ item: "pixelmon:cascade_badge", count: 1 }],
  },
  {
    id: 21,
    name: "Escoltar al profesor",
    logText: "El profesor no llegó a la Ruta 2. Nadie volvió a verle.",
    completeText: "",
    repeatable: false,
    type: 0,
    nextQuest: 0,
    category: "Pueblo Paleta",
    status: QuestStatus.FAILED,
    dialogId: 100,
    objectives: [{ name: "Llegar a la Ruta 2", progress: 0, total: 1 }],
    requirements: requirements(2),
    rewards: [{ item: "pixelmon:potion", count: 1 }],
  },
]

/** The twelve papers, in the order of the design's board. `unknown` has no quest field behind it: the showcase forces it. */
export const MS_PAPER_TYPES = ["letter", "checklist", "lab", "ledger", "strip", "pad", "ready", "envelope", "medal", "aged", "failed", "unknown"] as const
export type MsPaperType = (typeof MS_PAPER_TYPES)[number]

/** The three writers of the Membretes section: a row of the stationery table each, and one without. */
export const MS_GIVERS = [
  { key: "guardian", label: "Guardián del Descenso", dialogId: 4 },
  { key: "acreedor", label: "Casa del Acreedor", dialogId: 8 },
  { key: "none", label: "Sin membrete", dialogId: 100 },
] as const

/** One quest that `paperType` turns into `type`, written by the giver of `dialogId`. */
export function msPaperQuest(type: MsPaperType, dialogId: number, id: number): QuestData {
  const base = MS_QUESTS[1]
  const quest: QuestData = { ...base, id, dialogId, name: "Inspección de los pisos", logText: "Baja con cuidado y no toques nada.", nextQuest: -1, completion: undefined }
  switch (type) {
    case "letter":
      return { ...quest, status: QuestStatus.AVAILABLE, repeatable: false, objectives: [{ name: "Llegar al piso 3", progress: 0, total: 1 }] }
    case "checklist":
    case "lab":
      return {
        ...quest,
        status: QuestStatus.ACTIVE,
        repeatable: false,
        nextQuest: type === "lab" ? 912 : -1,
        objectives: [
          { name: "Revisar el ascensor", progress: 1, total: 1 },
          { name: "Revisar las escaleras", progress: 0, total: 1 },
          { name: "Hablar con el portero", progress: 0, total: 1 },
        ],
      }
    case "ledger":
      return {
        ...quest,
        status: QuestStatus.ACTIVE,
        repeatable: false,
        objectives: [
          { name: "Contar los sacos", progress: 1, total: 1 },
          { name: "Anotar las deudas", progress: 1, total: 1 },
          { name: "Cobrar al panadero", progress: 0, total: 1 },
          { name: "Cobrar al herrero", progress: 0, total: 1 },
          { name: "Cerrar la caja", progress: 0, total: 1 },
        ],
      }
    case "pad":
      return {
        ...quest,
        status: QuestStatus.AVAILABLE,
        repeatable: false,
        completion: "Instant",
        objectives: [{ name: "Anotar 5 matrículas", progress: 0, total: 5 }],
      }
    case "ready":
      return {
        ...quest,
        status: QuestStatus.ACTIVE,
        repeatable: false,
        completion: "Npc",
        completeText: "¡Ya tienes todo! Pásate por la portería cuando puedas.",
        objectives: [{ name: "Llegar al piso 3", progress: 1, total: 1 }],
      }
    case "strip":
      return { ...quest, status: QuestStatus.AVAILABLE, repeatable: true, objectives: [{ name: "Entregar partes", progress: 0, total: 3 }] }
    case "envelope":
    case "unknown":
      return { ...quest, status: QuestStatus.LOCKED, repeatable: false, requirements: { ...requirements(8, [11]), available: false } }
    case "medal":
      return { ...quest, status: QuestStatus.LOCKED, repeatable: false, requirements: { ...requirements(8, [11, 12]), available: false } }
    case "aged":
      return { ...quest, status: QuestStatus.COMPLETED, repeatable: false, objectives: [{ name: "Llegar al piso 3", progress: 1, total: 1 }] }
    case "failed":
      return { ...quest, status: QuestStatus.FAILED, repeatable: false, objectives: [{ name: "Llegar al piso 3", progress: 0, total: 1 }] }
  }
}
