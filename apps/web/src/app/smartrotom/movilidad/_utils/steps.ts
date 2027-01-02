import type { Job, JobMove, Move } from "@/app/smartrotom/trabajos/_utils/job"

export const STEPS = ["pick", "drop", "back", "park", "load", "deliver", "answer"] as const
export type StepId = (typeof STEPS)[number]
export type Step = { id: StepId; site: string; state: "done" | "now" | "later" }

/** What a job is made of, from taking the load to leaving the vehicle, and how far it has gone. */
export function stepsOf(job: Job): Step[] {
  const end = job.returning ? job.from : job.to
  const ids: [StepId, string][] =
    job.kind === "parcel"
      ? [["pick", job.from], [job.returning ? "back" : "drop", end], ["park", end]]
      : job.stage === 2
        ? [["load", job.from], ["deliver", job.to], ["answer", job.to]]
        : [["load", job.from], ["deliver", job.to]]
  return ids.map(([id, site], i) => ({ id, site, state: i < job.stage ? "done" : i === job.stage ? "now" : "later" }))
}

const MAIN: readonly Move[] = ["load", "unload", "deliver", "detour", "park"]
const LEAVE: readonly Move[] = ["cancel", "quit"]

/** The one thing that moves the job on, the rest, and the way out. A move about one lot of several is never the main one. */
export function movesOf(job: Job): { main: JobMove | null; rest: JobMove[]; leave: JobMove | null } {
  const moves = job.moves.filter((m) => m.move !== "accept")
  const main = moves.find((m) => MAIN.includes(m.move) && m.lot === undefined) ?? null
  const leave = moves.find((m) => LEAVE.includes(m.move)) ?? null
  return { main, leave, rest: moves.filter((m) => m !== main && m !== leave) }
}
