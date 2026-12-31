import type { ServiceAction, ServiceFrame } from "@/services/mcef/mcefApi"

export type ServiceJob = NonNullable<ServiceFrame["job"]>
export type ServiceBay = ServiceFrame["bays"][number]

export const PHASES = [
  "quote", "dispatch", "drive", "offer", "ready", "desplegar", "izar", "recoger", "viaje", "boarding", "return",
  "bajar", "soltar", "cerrar", "settle", "paused", "review", "handoff",
] as const
export type ServicePhase = (typeof PHASES)[number]

/** A phase this build knows, or null: a newer server may name one this phone has no words for. */
export function phaseOf(job: ServiceJob): ServicePhase | null {
  return (PHASES as readonly string[]).includes(job.phase) ? (job.phase as ServicePhase) : null
}

export const TOW_STAGES = ["approach", "pickup", "road", "drop"] as const

const DROPPING = ["bajar", "soltar", "cerrar", "settle", "handoff"]
/** Moments with a question or a problem in front: the four stages would say nothing true there. */
const NO_STAGES = ["quote", "offer", "review", "paused"]

/** The stage under way, or null when the tow is not moving through its stages. */
export function towStage(job: ServiceJob): number | null {
  if (!job.tow || job.assisted || job.stage === "aviso" || NO_STAGES.includes(job.phase)) return null
  if (DROPPING.includes(job.phase)) return 3
  if (job.phase === "return") return 2
  return job.physical ? 1 : 0
}

/** Seconds to arrive, only while the truck is on the road: a countdown over a stopped truck would be a lie. */
export function arrival(job: ServiceJob): number | null {
  return job.eta !== undefined && !job.stopped && (job.phase === "drive" || job.phase === "return") ? job.eta : null
}

/** The actions the server accepts in this phase, the main one first. The server still decides. */
export function jobActions(job: ServiceJob): ServiceAction[] {
  const actions: ServiceAction[] = []
  if (job.phase === "quote") actions.push("confirm")
  if (job.phase === "boarding") actions.push("board", "stay")
  if (job.phase === "offer" || job.alternative) actions.push("accept")
  if (job.phase === "paused" || job.phase === "review") actions.push("retry")
  if ((!job.physical && !["handoff", "review"].includes(job.phase)) || job.phase === "desplegar") actions.push("cancel")
  return actions
}

/** m:ss for a countdown or an arrival. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** «puerto/a» is bay A of Puerto. An id without a bay is only a site. */
export function splitBay(id: string): { site: string; name: string; bay: string } {
  const [site, bay = ""] = id.split("/")
  const words = site.replace(/[_-]+/g, " ").trim()
  return { site, name: words.charAt(0).toLocaleUpperCase() + words.slice(1), bay: bay.replace(/[_-]+/g, " ").toLocaleUpperCase() }
}

export type ParkingSite = { site: string; name: string; blocks: number; x: number; z: number; nearby: boolean; parked: boolean; free: number; bays: ServiceBay[] }

/** The bays by car park, nearest first, as the player thinks of them. */
export function parkingSites(bays: readonly ServiceBay[]): ParkingSite[] {
  const sites = new Map<string, ParkingSite>()
  for (const bay of bays) {
    const { site, name } = splitBay(bay.id)
    const entry = sites.get(site) ?? { site, name, blocks: bay.blocks, x: bay.x, z: bay.z, nearby: false, parked: false, free: 0, bays: [] }
    entry.blocks = Math.min(entry.blocks, bay.blocks)
    entry.nearby ||= bay.nearby
    entry.parked ||= bay.parked
    if (bay.status === "free" && !bay.parked) entry.free++
    entry.bays.push(bay)
    sites.set(site, entry)
  }
  return [...sites.values()].sort((a, b) => a.blocks - b.blocks)
}

/**
 * What can be done with the vehicle at a car park. Storing needs it parked in one of the bays; taking it out needs a
 * free one. Both happen at the desk, so the player has to be there. The server picks the bay, not the phone.
 */
export function siteAction(site: ParkingSite, state: string): "store" | "release" | null {
  if (!site.nearby) return null
  if (state === "WORLD" && site.parked) return "store"
  if (state === "STORED" && site.free > 0) return "release"
  return null
}

export const PLAYER_NAME = /^[A-Za-z0-9_]{1,16}$/
export const MAX_KEYS = 5
