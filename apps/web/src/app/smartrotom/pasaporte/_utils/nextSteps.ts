import type { ChapterKey, ClassKey, ClassRung, LogroTier } from "../_types"
import { classProgress, nextClass, seasonProgress, type SeasonRungLike, type StandingLike } from "./ladder"
import { POR, type LayoutMode } from "./layout"

/**
 * «Próximos pasos»: what to do next, derived from what the trainer already has. Nothing is
 * stored and nothing is invented — every step names a real badge, rung, logro or class from
 * the reads, and a source that failed simply contributes no step.
 *
 * Order (the design's `pasos()`): the closest unfinished circuit, then the season (rank to the
 * next rung, or the first battle if none has been fought), then in-progress logros by how close
 * they are, then the next class. Each step carries where it jumps to.
 */

/** Where activating a step goes: a ficha (a badge or a logro) or the first page of a chapter. */
export type JumpTarget =
  | { type: "ficha"; id: string; chapter: "medallas" | "competiciones" | "logros" }
  | { type: "chapter"; chapter: ChapterKey }

export type NextStep =
  | {
      kind: "circuit"
      circuit: string
      /** The badge to win next. */
      sealId: string
      sealName: string
      done: number
      total: number
      /** 0-100. */
      pct: number
      /** Only one badge left in the circuit. */
      last: boolean
      jump: JumpTarget
    }
  | {
      kind: "rank"
      nextName: string
      lp: number
      nextAt: number
      missingLp: number
      winsNeeded: number
      pct: number
      jump: JumpTarget
    }
  | {
      kind: "firstBattle"
      seasonName: string
      endsAt: string | null
      jump: JumpTarget
    }
  | {
      kind: "logro"
      id: string
      name: string
      description: string
      tier: LogroTier | null
      progress: number
      target: number
      /** 0-100. */
      pct: number
      jump: JumpTarget
    }
  | {
      kind: "class"
      nextKey: ClassKey
      /** Completion % at which the class is granted. */
      at: number
      /** The trainer's completion %. */
      completion: number
      /** Progress toward it, 0-100. */
      pct: number
      jump: JumpTarget
    }

export interface NextStepsInput {
  circuits: { name: string; badges: { id: string; name: string; done: boolean }[] }[]
  /** `null` between seasons (or a failed read): no season step. */
  season?: {
    name: string
    endsAt?: string | null
    standing: (StandingLike & { battles: number }) | null
    ladder: readonly SeasonRungLike[]
  } | null
  logros: {
    id: string
    name: string
    description?: string | null
    completed: boolean
    progress: number
    target: number
    tier?: LogroTier | null
  }[]
  /** The profile's completion %, and its API-provided class ladder. */
  completionPct: number
  classLadder: readonly ClassRung[]
}

const ratio = (progress: number, target: number) => (target > 0 ? Math.min(1, progress / target) : 0)
const pct = (r: number) => Math.round(r * 100)

export function nextSteps(input: NextStepsInput): NextStep[] {
  const steps: NextStep[] = []

  // 1 — the closest unfinished circuit (first wins on a tie, like the design)
  let best: { circuit: NextStepsInput["circuits"][number]; done: number; r: number } | null = null
  for (const circuit of input.circuits) {
    const total = circuit.badges.length
    const done = circuit.badges.filter((b) => b.done).length
    if (total === 0 || done === total) continue
    const r = done / total
    if (!best || r > best.r) best = { circuit, done, r }
  }
  if (best) {
    const seal = best.circuit.badges.find((b) => !b.done)!
    const total = best.circuit.badges.length
    steps.push({
      kind: "circuit",
      circuit: best.circuit.name,
      sealId: seal.id,
      sealName: seal.name,
      done: best.done,
      total,
      pct: pct(best.r),
      last: total - best.done === 1,
      jump: { type: "ficha", id: seal.id, chapter: "medallas" },
    })
  }

  // 2 — the season: the next rung, or the first battle
  const season = input.season
  if (season) {
    const standing = season.standing
    if (standing && standing.battles > 0) {
      const p = seasonProgress(standing, season.ladder)
      if (p.next) {
        steps.push({
          kind: "rank",
          nextName: p.next.name ?? p.next.key,
          lp: standing.lp,
          nextAt: p.missingLp + standing.lp,
          missingLp: p.missingLp,
          winsNeeded: p.winsNeeded,
          pct: p.pct,
          jump: { type: "chapter", chapter: "temporada" },
        })
      }
    } else {
      steps.push({
        kind: "firstBattle",
        seasonName: season.name,
        endsAt: season.endsAt ?? null,
        jump: { type: "chapter", chapter: "temporada" },
      })
    }
  }

  // 3 — logros already under way, closest first
  input.logros
    .filter((l) => !l.completed && l.target > 1 && l.progress > 0)
    .sort((a, b) => ratio(b.progress, b.target) - ratio(a.progress, a.target))
    .forEach((l) => {
      steps.push({
        kind: "logro",
        id: l.id,
        name: l.name,
        description: l.description ?? "",
        tier: l.tier ?? null,
        progress: l.progress,
        target: l.target,
        pct: pct(ratio(l.progress, l.target)),
        jump: { type: "ficha", id: l.id, chapter: "logros" },
      })
    })

  // 4 — the next class, from the API's own ladder
  const next = nextClass(input.completionPct, input.classLadder)
  if (next) {
    steps.push({
      kind: "class",
      nextKey: next.key,
      at: next.min,
      completion: input.completionPct,
      pct: classProgress(input.completionPct, input.classLadder),
      jump: { type: "chapter", chapter: "identidad" },
    })
  }

  return steps
}

/** The cover's slip shows 3 steps, 2 in the compact (in-game) layout. */
export function slipSteps(steps: readonly NextStep[], mode: LayoutMode): NextStep[] {
  return steps.slice(0, mode === "compact" ? 2 : 3)
}

/** The index's right leaf shows as many as fit the layout (5 / 5 / 3 / 5). */
export function leafSteps(steps: readonly NextStep[], mode: LayoutMode): NextStep[] {
  return steps.slice(0, POR[mode].pasos)
}
