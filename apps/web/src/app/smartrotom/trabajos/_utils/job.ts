import { options, type Frame } from "../_components/model"

export type Spot = { x: number; z: number }
/** The server sends the deadline of a parcel in seconds since 1970. */
export type Parcel = NonNullable<Frame["job"]> & { deadline?: number }

export type JobKind = "parcel" | "freight" | "contract"
export const MOVES = ["accept", "load", "cancel", "deliver", "unload", "detour", "return", "swap", "park", "quit"] as const
export type Move = (typeof MOVES)[number]
/** Something the server lets the player do now. `lot` is there when it is about one lot of several. */
export type JobMove = { cmd: string; move: Move; lot?: number }

/** The job a player is carrying, whoever gave it: where it goes next, what it pays and what can be done here. */
export type Job = {
  kind: JobKind
  id: string
  from: string
  to: string
  /** 0 going for the load · 1 taking it · 2 leaving the vehicle. */
  stage: 0 | 1 | 2
  /** The place it goes next. `at` is missing when the server only says its name. */
  next: { site: string; at: Spot | null }
  /** The load is going back to where it came from, so nothing is delivered. */
  returning: boolean
  pay: number
  vehicle: string
  /** The bank has not answered yet: loading has to wait. */
  waiting: boolean
  /** Seconds since 1970 to collect the vehicle. Only while going for it. */
  until: number | null
  moves: JobMove[]
}

const spot = (coords: unknown): Spot | null => (Array.isArray(coords) && coords.length >= 3 ? { x: coords[0], z: coords[2] } : null)

function movesOf(section: "parcel" | "freight", frame: Frame): JobMove[] {
  return options(section, frame).flatMap(({ cmd, label }) => (MOVES.includes(label as Move) ? [{ cmd, move: label as Move }] : []))
}

export const parcelOf = (frame: Frame | null): Parcel | null => frame?.job ?? null

/** Going for the parcel, bringing it back or leaving the bike where it came back: all of it is at the depot. */
const AT_ORIGIN = ["PICKUP", "RETURNING", "DEPOSITED"]
const PARCEL_STAGE: Record<string, Job["stage"]> = { PICKUP: 0, TRANSIT: 1, RETURNING: 1, DELIVERED: 2, DEPOSITED: 2 }

/** The parcel under way. An offer is not one: nobody has taken it yet. */
export function parcelJob(frame: Frame | null): Job | null {
  const parcel = parcelOf(frame)
  const stage = parcel ? PARCEL_STAGE[parcel.step] : undefined
  if (!frame || !parcel || stage === undefined) return null
  const going = stage === 0
  const back = AT_ORIGIN.includes(parcel.step)
  return {
    kind: "parcel",
    id: parcel.id,
    from: parcel.origin,
    to: parcel.destination,
    stage,
    next: { site: back ? parcel.origin : parcel.destination, at: spot(back ? frame.origin : frame.destination) },
    returning: back && !going,
    pay: parcel.gross,
    vehicle: "vespiquen",
    waiting: going && !parcel.ready,
    until: going && parcel.deadline ? parcel.deadline : null,
    moves: movesOf("parcel", frame),
  }
}

/** What each cargo module goes on. The server names modules, never the picture of the vehicle that carries them. */
export const MODULES = [
  { id: "transporygoncargo", vehicle: "transporygon" },
  { id: "elgyemcaja", vehicle: "elgyem" },
  { id: "elgyemplataforma", vehicle: "elgyem" },
  { id: "elgyemfrigo", vehicle: "elgyem" },
  { id: "wailordviveres", vehicle: "wailord" },
] as const
export type ModuleId = (typeof MODULES)[number]["id"]
export const moduleOf = (id: string | undefined) => MODULES.find((m) => m.id === id) ?? null

export type Freight = { id: string; version: number; module: string; vehicle: string; origin: string; target: string; at: Spot | null; metres: number; minutes: number; pay: number; lots: Lot[]; details: string[]; state: string }
export type Lot = { seal: string; site: string; amount: number | null; state: string }

/** «a1b2c3 · sakura · 120 ₽ · A bordo». A line written another way stays whole in `state`. */
export function readLot(line: string): Lot {
  const parts = line.split(" · ")
  const amount = /^(\d+) ₽$/.exec(parts[2] ?? "")
  return parts.length === 4 && amount ? { seal: parts[0], site: parts[1], amount: Number(amount[1]), state: parts[3] } : { seal: "", site: "", amount: null, state: line }
}

export function freightOf(frame: Frame | null): Freight | null {
  if (!frame?.id || frame.version === undefined || typeof frame.origin !== "string") return null
  const cargo = (frame as Frame & { module?: string }).module ?? ""
  return {
    id: frame.id,
    version: frame.version,
    module: cargo,
    vehicle: moduleOf(cargo)?.vehicle ?? frame.model ?? "",
    origin: frame.origin,
    target: frame.target ?? "",
    at: spot(frame.coords),
    metres: frame.metres ?? 0,
    minutes: frame.minutes ?? 0,
    pay: frame.gross ?? 0,
    lots: (frame.lots ?? []).map(readLot),
    details: frame.details ?? [],
    state: frame.state ?? "",
  }
}

export function freightJob(frame: Frame | null): Job | null {
  const f = freightOf(frame)
  if (!frame || !f || !["WAIT", "READY", "TRANSIT"].includes(f.state)) return null
  const going = f.state !== "TRANSIT"
  return {
    kind: "freight",
    id: f.id,
    from: f.origin,
    to: f.target,
    stage: going ? 0 : 1,
    next: { site: going ? f.origin : f.target, at: going ? null : f.at },
    returning: false,
    pay: f.pay,
    vehicle: f.vehicle,
    waiting: f.state === "WAIT",
    until: null,
    moves: movesOf("freight", frame),
  }
}
