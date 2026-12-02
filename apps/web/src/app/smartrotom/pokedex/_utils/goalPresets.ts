import type { DexBreakdown } from "../_hooks/useDexBreakdown"
import type { WeekActivity } from "./captureLog"
import { TYPE_COLORS } from "./typeColors"

/**
 * Goal presets for the home "Goals" card. Every one is computed from data the
 * page already has (the player's dex, the species catalogue, the recent
 * registries) — no preset needs an API that does not exist.
 *
 * A preset resolves to `null` when its data is missing (e.g. no Ultra Beasts in
 * this datapack), and the picker hides it.
 */
export const MAX_GOALS = 3
export const DEFAULT_GOALS = ["next-gen", "week-catch", "type-master"] as const

export type GoalContext = { breakdown: DexBreakdown; week: WeekActivity; streak: number }

export type GoalProgress = {
  value: number
  total: number
  color: string
  /** Lower bound: the registries read hit its row cap, there may be more. */
  atLeast?: boolean
  gen?: number
  type?: string
}

type Preset = { id: string; group: "collection" | "generation"; compute: (ctx: GoalContext) => GoalProgress | null }

const ACCENT = "var(--pk-accent, #fb923c)"

function nextMilestone(n: number): number {
  for (const step of [10, 25, 50, 100]) if (n < step) return step
  return (Math.floor(n / 100) + 1) * 100
}

const COLLECTION: Preset[] = [
  {
    id: "next-gen",
    group: "collection",
    compute: ({ breakdown }) => {
      const open = breakdown.gens.filter((g) => g.total > 0 && g.caught < g.total)
      const pick = open.sort((a, b) => b.caught / b.total - a.caught / a.total || a.total - b.total)[0]
      if (!pick) return null
      return { value: pick.caught, total: pick.total, color: ACCENT, gen: pick.gen }
    },
  },
  {
    id: "catch-milestone",
    group: "collection",
    compute: ({ breakdown }) => {
      const n = breakdown.species.caught
      return { value: n, total: Math.min(nextMilestone(n), breakdown.species.total), color: "#34d399" }
    },
  },
  {
    id: "week-catch",
    group: "collection",
    compute: ({ week }) => ({ value: week.caught, total: 10, color: "#fb923c", atLeast: week.truncated }),
  },
  {
    id: "streak-7",
    group: "collection",
    compute: ({ streak }) => ({ value: Math.min(streak, 7), total: 7, color: "#f97316" }),
  },
  {
    id: "type-master",
    group: "collection",
    compute: ({ breakdown }) => ({
      value: breakdown.types.filter((s) => s.caught > 0).length,
      total: breakdown.types.length,
      color: "#22d3ee",
    }),
  },
  {
    id: "type-specialist",
    group: "collection",
    compute: ({ breakdown }) => {
      const open = breakdown.types.filter((s) => s.total > 0 && s.caught < s.total)
      const pick = open.sort((a, b) => b.caught / b.total - a.caught / a.total || a.total - b.total)[0]
      if (!pick) return null
      return { value: pick.caught, total: pick.total, color: TYPE_COLORS[pick.type] ?? ACCENT, type: pick.type }
    },
  },
  {
    id: "shiny-hunter",
    group: "collection",
    compute: ({ breakdown }) => {
      const n = breakdown.shiny
      return { value: n, total: n < 10 ? 10 : (Math.floor(n / 25) + 1) * 25, color: "#f0abfc" }
    },
  },
  {
    id: "explorer",
    group: "collection",
    compute: ({ breakdown }) => ({
      value: breakdown.species.seen,
      total: Math.ceil(breakdown.species.total / 2),
      color: "#fbbf24",
    }),
  },
  {
    id: "legendary",
    group: "collection",
    compute: ({ breakdown }) =>
      breakdown.legendary.total > 0
        ? { value: breakdown.legendary.caught, total: breakdown.legendary.total, color: "#facc15" }
        : null,
  },
  {
    id: "ultra-beasts",
    group: "collection",
    compute: ({ breakdown }) =>
      breakdown.ultraBeasts.total > 0
        ? { value: breakdown.ultraBeasts.caught, total: breakdown.ultraBeasts.total, color: "#c084fc" }
        : null,
  },
]

const genPreset = (gen: number): Preset => ({
  id: `gen-${gen}`,
  group: "generation",
  compute: ({ breakdown }) => {
    const g = breakdown.gens.find((x) => x.gen === gen)
    return g && g.total > 0 ? { value: g.caught, total: g.total, color: ACCENT, gen } : null
  },
})

/** Every preset available for this catalogue: the collection ones, then one per generation. */
export function goalPresets(breakdown: DexBreakdown | null): Preset[] {
  return [...COLLECTION, ...(breakdown?.gens ?? []).map((g) => genPreset(g.gen))]
}

export function isGoalId(value: unknown): value is string {
  return typeof value === "string" && /^(gen-\d+|[a-z-]+)$/.test(value)
}

export type { Preset as GoalPreset }
