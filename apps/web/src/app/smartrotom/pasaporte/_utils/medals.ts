import type { useTranslations } from "next-intl"
import type { PasaporteLogroEntity, UserAchievement } from "@boffmedia/shared"
import type { LogroTier } from "../_types"
import type { ExtendedPokemonW } from "@/types/dto/pc-pokemon.dto"
import { ASSET, staticAsset } from "@/lib/assets"

/** The real badge artwork, served by the API next to the game's own icons. */
export function badgeArt(icon: string | null | undefined): string | undefined {
  return icon ? staticAsset(ASSET.smartrotom.img, 'logros', `${icon}.webp`) : undefined
}

/** Categories arrive accented and mixed-case; compare on a folded form, never on the raw string. */
export function fold(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
}

export function isGym(achievement: UserAchievement): boolean {
  return fold(achievement.category) === "gimnasios"
}

export function isCompetition(achievement: UserAchievement): boolean {
  const category = fold(achievement.category)
  return category === "ligas" || category === "frente batalla"
}

export function isLiga(achievement: UserAchievement): boolean {
  return fold(achievement.category) === "ligas"
}

export function isFrente(achievement: UserAchievement): boolean {
  return fold(achievement.category) === "frente batalla"
}

/**
 * The chapter whose list holds an achievement's ficha: gyms in Medallas, leagues and the
 * Frente de Batalla in Competiciones, everything else in Logros.
 */
export function chapterOfAchievement(
  achievement: Pick<UserAchievement, "category">,
): "medallas" | "competiciones" | "logros" {
  const category = fold(achievement.category)
  if (category === "gimnasios") return "medallas"
  if (category === "ligas" || category === "frente batalla") return "competiciones"
  return "logros"
}

/** `completed` is 0/1 from the API, never a boolean. */
export function isEarned(achievement: UserAchievement): boolean {
  return !!achievement.completed
}

/**
 * The wax a seal is struck in.
 *
 * An achievement has NO type, element or colour column, so a seal cannot be inked by its
 * gym leader's Pokémon type. Instead the ink is a deterministic function of the badge's
 * own id: the same badge is always the same colour, on every device, and two badges are
 * almost never the same. It is presentation, not data — nothing is being claimed about
 * the gym.
 */
const WAX: string[] = [
  "156 59 54", // oxblood
  "47 111 126", // teal
  "110 74 134", // plum
  "106 120 56", // olive
  "43 74 114", // info
  "184 160 56", // brass
  "176 96 40", // rust
  "112 88 72", // umber
]

export function sealInk(id: string): string {
  let hash = 2166136261
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return WAX[(hash >>> 0) % WAX.length]
}

export interface Circuit {
  /** The real `subcategory` column — there is no `circuit` field anywhere in the API. */
  name: string
  badges: UserAchievement[]
  done: number
  pct: number
}

/** The gym badges, grouped by circuit, in the order the API lists them. */
export function circuitsOf(
  achievements: UserAchievement[] = [],
  t: ReturnType<typeof useTranslations>,
): Circuit[] {
  const groups = new Map<string, UserAchievement[]>()

  for (const achievement of achievements) {
    if (!isGym(achievement)) continue
    const name = (achievement.subcategory ?? "").trim() || t("medallas.noCircuit")
    const list = groups.get(name)
    if (list) list.push(achievement)
    else groups.set(name, [achievement])
  }

  return [...groups.entries()].map(([name, badges]) => {
    const done = badges.filter(isEarned).length
    return {
      name,
      badges,
      done,
      pct: badges.length > 0 ? Math.round((done / badges.length) * 100) : 0,
    }
  })
}

/**
 * The team the badge was won with. `achievement.team` is the replay's `team1`, stored as a
 * JSON string — and it is null on old rows and malformed on a few, so the parse is guarded:
 * a broken blob means "no team was recorded", never a blank page.
 */
export function parseTeam(team: string | null | undefined): ExtendedPokemonW[] {
  if (!team) return []
  try {
    const parsed: unknown = JSON.parse(team)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((mon): mon is ExtendedPokemonW => !!mon && typeof mon === "object")
  } catch {
    return []
  }
}

/** A move slot comes back as a plain string, and an empty slot as null. */
export function moveName(move: unknown): string | null {
  if (typeof move === "string") return move.trim() || null
  if (move && typeof move === "object" && "name" in move) {
    const name = (move as { name?: unknown }).name
    return typeof name === "string" ? name : null
  }
  return null
}

/**
 * Everything one ficha page prints, joined by id from the two reads that describe the same row:
 * `/achievement/get-achievements` (the date, the team, the replay) and `/pasaporte/logros`
 * (points, tier, rarity, progress). Either side may be missing; at least one must be given.
 */
export interface Ficha {
  id: string
  name: string
  description: string
  category: string
  subcategory: string | null
  icon: string | null
  done: boolean
  completedAt: string | null
  points: number | null
  tier: LogroTier | null
  /** Share of trainers who have it, in percent. */
  rarity: number | null
  progress: number
  target: number
  /** What is still missing: `target - progress`, never below 0. */
  missing: number
  team: ExtendedPokemonW[]
  /** The achievement's own replay transcript, when it recorded one. */
  replay: string | null
}

export function fichaOf(
  achievement: UserAchievement | null | undefined,
  logro: PasaporteLogroEntity | null | undefined,
): Ficha | null {
  const base = achievement ?? logro
  if (!base) return null

  const done = !!(achievement?.completed ?? logro?.completed)
  const target = logro && logro.target > 0 ? logro.target : 1
  const progress = logro ? Math.max(0, logro.progress) : done ? 1 : 0
  const completedAt = achievement?.completedAt ?? logro?.completedAt ?? null

  return {
    id: base.id,
    name: base.name,
    description: base.description ?? "",
    category: base.category ?? "",
    subcategory: base.subcategory ?? null,
    icon: base.icon ?? null,
    done,
    completedAt: completedAt ? String(completedAt) : null,
    points: logro ? logro.points : null,
    tier: logro ? logro.tier : null,
    rarity: logro ? logro.rarity : null,
    progress,
    target,
    missing: Math.max(0, target - progress),
    team: parseTeam(achievement?.team),
    replay: achievement?.replay?.trim() ? achievement.replay : null,
  }
}
