import { options, type Frame } from "@/app/smartrotom/trabajos/_components/model"
import { landPilot } from "@/app/smartrotom/trabajos/_utils/pilot"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"

export type RentalModel = "vespiquen" | "wailord"
export const RENTALS: readonly RentalModel[] = landPilot ? ["vespiquen"] : ["vespiquen", "wailord"]

export type Contract = NonNullable<Frame["contract"]>
export type Offer = NonNullable<Frame["offer"]>

/** What the server lets the player do with a rental now. The cost is there only when it charges something. */
export type RentalMove = "giveBack" | "overflow" | "extend" | "claim" | "finish" | "land" | "sign"
export type RentalAction = { cmd: string; move: RentalMove; amount?: number }

const MOVES: readonly string[] = ["giveBack", "overflow", "extend", "claim", "finish", "land", "sign"] satisfies RentalMove[]

export function rentalActions(frame: Frame | null): RentalAction[] {
  if (!frame) return []
  return options("rent", frame, landPilot).flatMap(({ cmd, label, amount }) => (MOVES.includes(label) ? [{ cmd, move: label as RentalMove, amount }] : []))
}

/** The rental the player is holding, or null once it is over. */
export function liveContract(frame: Frame | null): Contract | null {
  const contract = frame?.contract
  return contract && !["DONE", "FAILED"].includes(contract.state) ? contract : null
}

/** Whole minutes left, never less than one while there is time: «0 min» would read as over. */
export function minutesLeft(until: number, now: number): number {
  return until <= now ? 0 : Math.max(1, Math.round((until - now) / 60))
}

export type RentalPoint = { id: string; name: string; x: number; z: number; distance: number | null; room: "free" | "taken" | null }

/** The rental points of one model, nearest first. Room is known only once the server has priced a rental. */
export function rentalPoints(frame: Frame | null, model: RentalModel, here: { x: number; z: number } | null): RentalPoint[] {
  const capacity = frame?.offer?.price.model === model ? frame.offer.capacity : undefined
  return (frame?.stations ?? [])
    .filter((s) => s.model === model)
    .map((s) => {
      const [x, , z] = s.coords
      const room = capacity?.[s.id]
      return { id: s.id, name: siteName(s.id), x, z, distance: here ? Math.hypot(here.x - x, here.z - z) : null, room: room === undefined ? null : room === "disponible" ? ("free" as const) : ("taken" as const) }
    })
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
}
