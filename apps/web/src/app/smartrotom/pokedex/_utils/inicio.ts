import type { PossibleSpawn } from "../_components/PossibleSpawns"
import { favoriteKey } from "../_hooks/useFavorites"
import { MILESTONE_STEPS } from "./milestones"
import { byRarity, classifyRarity, RARITY_ORDER, spawnKey, type RarityTier } from "./spawnRarity"

/**
 * Pure rules behind Inicio («Cerca de ti»): which tiles a filter keeps, how they group and order,
 * which one is selected, what changed since the last reading and what the voice line says.
 * No React in here, so every rule is testable without a browser.
 */

// PokedexStatus is a numeric enum (UNSEEN 0, SEEN 1, CAUGHT 2, SHINY 3); plain numbers keep this
// file free of the store and service imports dexUtils pulls in.
const UNSEEN = 0
const CAUGHT = 2
const SHINY = 3

/** The status of a spawn for the signed-in player, or null when there is no player data. */
export type StatusOf = (spawn: PossibleSpawn) => number | null
export type IsFollowed = (spawn: PossibleSpawn) => boolean

export const FILTERS = ["all", "missing", "unseen", "following"] as const
export type InicioFilter = (typeof FILTERS)[number]

export function matches(filter: InicioFilter, status: number | null, followed: boolean): boolean {
  switch (filter) {
    case "all":
      return true
    case "missing":
      return status !== null && status !== CAUGHT && status !== SHINY
    case "unseen":
      return status === UNSEEN
    case "following":
      return followed
  }
}

export function filterSpawns(filter: InicioFilter, spawns: readonly PossibleSpawn[], statusOf: StatusOf, isFollowed: IsFollowed): PossibleSpawn[] {
  return spawns.filter((s) => matches(filter, statusOf(s), isFollowed(s)))
}

/** The four counts shown on the filter buttons, over the whole reading. */
export function filterCounts(spawns: readonly PossibleSpawn[], statusOf: StatusOf, isFollowed: IsFollowed): Record<InicioFilter, number> {
  const counts: Record<InicioFilter, number> = { all: 0, missing: 0, unseen: 0, following: 0 }
  for (const spawn of spawns) {
    const status = statusOf(spawn)
    const followed = isFollowed(spawn)
    for (const filter of FILTERS) if (matches(filter, status, followed)) counts[filter]++
  }
  return counts
}

export type RarityGroup = { tier: RarityTier; spawns: PossibleSpawn[] }

/** One group per rarity, rarest first, each sorted by chance then dex then form. Empty groups are dropped. */
export function groupByRarity(spawns: readonly PossibleSpawn[]): RarityGroup[] {
  const byTier = new Map<RarityTier, PossibleSpawn[]>()
  for (const spawn of spawns) {
    const tier = classifyRarity(spawn.percentage)
    const list = byTier.get(tier)
    if (list) list.push(spawn)
    else byTier.set(tier, [spawn])
  }
  return RARITY_ORDER.filter((tier) => byTier.has(tier)).map((tier) => ({ tier, spawns: [...(byTier.get(tier) as PossibleSpawn[])].sort(byRarity) }))
}

/** The shown tiles as the board draws them: row by row, rarest first. */
export function boardOrder(shown: readonly PossibleSpawn[]): PossibleSpawn[] {
  return groupByRarity(shown).flatMap((group) => group.spawns)
}

/** The tile's place in board order with the size of the scope it is counted in. */
export function ordinalOf(key: string, shown: readonly PossibleSpawn[]): { n: number; total: number } | null {
  const index = boardOrder(shown).findIndex((s) => spawnKey(s) === key)
  return index < 0 ? null : { n: index + 1, total: shown.length }
}

/** The first followed Pokémon in board order, else the rarest. */
export function defaultSelection(shown: readonly PossibleSpawn[], isFollowed: IsFollowed): string | null {
  const ordered = boardOrder(shown)
  const pick = ordered.find(isFollowed) ?? ordered[0]
  return pick ? spawnKey(pick) : null
}

/** A refresh keeps the selected tile while it is still shown; otherwise the default applies. */
export function keepSelection(prevKey: string | null, shown: readonly PossibleSpawn[], isFollowed: IsFollowed): string | null {
  if (prevKey && shown.some((s) => spawnKey(s) === prevKey)) return prevKey
  return defaultSelection(shown, isFollowed)
}

/** Keys in the current live reading that the previous one did not have. Empty for the first reading. */
export function newKeys(prev: ReadonlySet<string> | null, current: ReadonlySet<string>): Set<string> {
  const fresh = new Set<string>()
  if (!prev) return fresh
  for (const key of current) if (!prev.has(key)) fresh.add(key)
  return fresh
}

/** What changed between two live readings, for the polite live region; null when nothing did. */
export function liveChange(prev: ReadonlySet<string> | null, current: ReadonlySet<string>): { count: number; added: number; gone: number } | null {
  if (!prev) return null
  let added = 0
  let gone = 0
  for (const key of current) if (!prev.has(key)) added++
  for (const key of prev) if (!current.has(key)) gone++
  return added === 0 && gone === 0 ? null : { count: current.size, added, gone }
}

/** Eyes go wide when something in the live reading is in the top tier or is followed. */
export function isWide(spawns: readonly PossibleSpawn[], followedKeys: ReadonlySet<string>): boolean {
  return spawns.some((s) => classifyRarity(s.percentage) === "legendary" || followedKeys.has(favoriteKey(s.dex, s.form)))
}

/**
 * The spawn the band's readout names while the eyes are wide: the first followed one in board
 * order, else the board's first tile (the rarest of the top tier). Null when the eyes are not wide.
 */
export function readoutPick(spawns: readonly PossibleSpawn[], followedKeys: ReadonlySet<string>): PossibleSpawn | null {
  if (!isWide(spawns, followedKeys)) return null
  const ordered = boardOrder(spawns)
  return ordered.find((s) => followedKeys.has(favoriteKey(s.dex, s.form))) ?? ordered[0] ?? null
}

/** One row of GET spawns/:name, as far as the Niveles line reads it. */
export type SpawnLevelRow = { minLevel?: number | null; maxLevel?: number | null; stringLocationTypes?: string[] | null }

/** The level range over every row and the most frequent first location type (the raw enum). */
export function levelLine(rows: readonly SpawnLevelRow[] | null | undefined): { min: number; max: number; method: string | null } | null {
  let min = Infinity
  let max = -Infinity
  const methods = new Map<string, number>()
  for (const row of rows ?? []) {
    if (typeof row.minLevel === "number" && Number.isFinite(row.minLevel)) min = Math.min(min, row.minLevel)
    if (typeof row.maxLevel === "number" && Number.isFinite(row.maxLevel)) max = Math.max(max, row.maxLevel)
    const method = row.stringLocationTypes?.[0]
    if (method) methods.set(method, (methods.get(method) ?? 0) + 1)
  }
  if (!Number.isFinite(min) && !Number.isFinite(max)) return null
  if (!Number.isFinite(min)) min = max
  if (!Number.isFinite(max)) max = min
  let method: string | null = null
  let best = 0
  for (const [name, count] of methods) {
    if (count > best) {
      best = count
      method = name
    }
  }
  return { min, max, method }
}

/** The next species milestone: how many are left and the goal; "complete" at the dexable total. */
export function milestone(caught: number, total: number): { left: number; goal: number } | "complete" | null {
  if (!(total > 0)) return null
  if (caught >= total) return "complete"
  const next = MILESTONE_STEPS.find((step) => step <= total && caught < step)
  const goal = next ?? total
  return { left: goal - caught, goal }
}

// ---- Voice line ------------------------------------------------------------------------------

/** A spawn the voice line names. An unseen one is said by its number, never by its name. */
export type VoiceRef = { name: string } | { unseenNo: string }

export type VoiceState = {
  feed: "loading" | "ready"
  lost: boolean
  stale: boolean
  sample: boolean
  /** No signed-in player (or no Minecraft player). */
  signedOut: boolean
  /** The Pokédex request failed: never the same words as signed out. */
  dexError: boolean
  /** Signals in the whole reading. */
  count: number
  /** Signals the filter keeps. */
  shown: number
  filter: InicioFilter
  /** How many Pokémon the player follows, for the empty-following wording. */
  followedCount: number
  followed: VoiceRef | null
}

export type VoicePart = { key: string; count?: number; ref?: VoiceRef }

/** What the voice line says, as message keys the board translates; one or two sentences. */
export function voiceSentence(state: VoiceState): VoicePart[] {
  if (state.feed === "loading") return [{ key: "voice.loading" }]
  if (state.lost || state.stale) return [{ key: "voice.lost" }]
  if (state.sample) return [{ key: "voice.sample" }]
  if (state.dexError) return [{ key: "voice.dexError" }]
  if (state.signedOut) return [{ key: "voice.signedOut" }]
  if (state.count === 0) return [{ key: "voice.none" }]
  if (state.filter !== "all" && state.shown === 0) {
    if (state.filter === "following") return [{ key: state.followedCount > 0 ? "inicio.empty.followAwayTitle" : "inicio.empty.followNoneTitle" }]
    return [{ key: state.filter === "missing" ? "inicio.empty.missingTitle" : "inicio.empty.unseenTitle" }]
  }
  const reading: VoicePart = { key: "voice.reading", count: state.count }
  // The rarest signal is the panel's sentence, not the voice's: the line only adds what the board does not say.
  if (state.followed) return [reading, { key: "voice.following", ref: state.followed }]
  return [reading]
}

// ---- URL params ------------------------------------------------------------------------------

const VER_BY_PARAM: Record<string, InicioFilter> = { "sin-capturar": "missing", "sin-ver": "unseen", siguiendo: "following" }
const PARAM_BY_VER: Record<InicioFilter, string | null> = { all: null, missing: "sin-capturar", unseen: "sin-ver", following: "siguiendo" }

/** ?ver= to a filter; an unknown value is ignored (null). ?fav=1 is an alias that opens on Siguiendo. */
export function parseVer(raw: string | null | undefined, fav?: string | null): InicioFilter | null {
  if (raw && Object.prototype.hasOwnProperty.call(VER_BY_PARAM, raw)) return VER_BY_PARAM[raw]
  if (!raw && fav === "1") return "following"
  return null
}

/** The ?ver= value for a filter; null for Todos, which leaves the param off. */
export function verParam(filter: InicioFilter): string | null {
  return PARAM_BY_VER[filter]
}

/** ?sel= is `{dex}:{form}`; anything else is ignored (null). */
export function parseSel(raw: string | null | undefined): string | null {
  if (!raw) return null
  const value = raw.trim().toLowerCase()
  return /^\d{1,4}:[a-z0-9_-]{1,40}$/.test(value) ? value : null
}

/** The ?sel= value for a selected tile key (`dex:form:palette` -> `dex:form`). */
export function selParam(key: string): string {
  return key.split(":").slice(0, 2).join(":")
}

/** The tile key a ?sel= value points at in this reading, or null when no tile matches. */
export function resolveSel(sel: string | null, shown: readonly PossibleSpawn[]): string | null {
  if (!sel) return null
  const match = boardOrder(shown).find((s) => favoriteKey(s.dex, s.form) === sel)
  return match ? spawnKey(match) : null
}
