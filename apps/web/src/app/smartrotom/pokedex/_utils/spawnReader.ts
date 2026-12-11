import type { PossibleSpawn } from "../_components/PossibleSpawns"
import { spawnKey } from "./spawnRarity"
import { parsePlace, samePlace, type Place } from "./worldContext"

export const SPAWN_REFRESH_MS = 30_000

/** `sample` = the static placeholder list (every spawn at 5 %), never live data. */
export type SpawnFeed = { state: "loading" } | { state: "ready"; spawns: PossibleSpawn[]; sample: boolean }

export type SpawnReaderState = {
  feed: SpawnFeed
  /** Time of the last good live reading; stays put while a later read fails. */
  lastReadAt: number | null
  /** A read failed after a good live one: the last live list is kept. */
  stale: boolean
  /** A read failed and nothing live was ever read: the list is empty, never the placeholder. */
  lost: boolean
  /** spawnKey set of the live reading before the current one; null until there are two. */
  prevKeys: ReadonlySet<string> | null
  /** When the key set of the live reading last changed; null until it does. */
  changedAt: number | null
  busy: boolean
  /**
   * Where and when the player is (biome, time slots, weather), from the same cycle as the spawns.
   * Null until a read carries any of it, and always null for an old mod. A failed place read keeps
   * the last place; it never touches the spawn fields above.
   */
  place: Place | null
}

export type SpawnReadResult = { error?: unknown; data?: unknown }

export type SpawnReaderOptions = {
  read: () => Promise<SpawnReadResult>
  /** The place read (`GET_USER_DATA`). Optional: without it `place` stays null. Runs on the spawns' cycle, no timer of its own. */
  readPlace?: () => Promise<SpawnReadResult>
  inGame: () => boolean
  /** The list shown once outside the game. */
  placeholder: PossibleSpawn[]
  now: () => number
  setTimer: (run: () => void, ms: number) => unknown
  clearTimer: (handle: unknown) => void
  onChange: (state: SpawnReaderState) => void
}

export type SpawnReader = {
  start: () => void
  stop: () => void
  /** Reads now. While a read is in flight it returns that same promise. */
  refresh: () => Promise<void>
  getState: () => SpawnReaderState
}

function sameKeys(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false
  for (const key of a) if (!b.has(key)) return false
  return true
}

/**
 * The one place that talks to the game for spawns. Framework-free so a test can drive it with
 * fake timers.
 *
 * - Outside the game there is nothing to read: the placeholder is served once, no timer runs.
 * - In the game, one timer is scheduled after each read settles (never two reads in flight).
 * - A failed read after a good live one keeps that list (stale); with nothing live it is lost.
 */
export function createSpawnReader(options: SpawnReaderOptions): SpawnReader {
  let state: SpawnReaderState = {
    feed: { state: "loading" },
    lastReadAt: null,
    stale: false,
    lost: false,
    prevKeys: null,
    changedAt: null,
    busy: false,
    place: null,
  }
  let running = false
  let timer: unknown = null
  let inFlight: Promise<void> | null = null
  let liveKeys: ReadonlySet<string> | null = null
  let hasLive = false

  const emit = (patch: Partial<SpawnReaderState>) => {
    state = { ...state, ...patch }
    options.onChange(state)
  }

  const clear = () => {
    if (timer !== null) options.clearTimer(timer)
    timer = null
  }

  const schedule = () => {
    clear()
    if (!running || !options.inGame()) return
    timer = options.setTimer(() => {
      timer = null
      void refresh()
    }, SPAWN_REFRESH_MS)
  }

  let placeInFlight = false

  /** Starts the place read next to a spawn read; it settles on its own and never blocks or fails the spawns. */
  function readPlaceAlongside(): void {
    if (!options.readPlace || placeInFlight) return
    placeInFlight = true
    options
      .readPlace()
      .catch((): SpawnReadResult => ({ error: true }))
      .then((result) => {
        placeInFlight = false
        if (!running || result.error) return
        const next = parsePlace(result.data)
        if (!samePlace(state.place, next)) emit({ place: next })
      })
  }

  async function read(): Promise<void> {
    if (!options.inGame()) {
      emit({ feed: { state: "ready", spawns: options.placeholder, sample: true }, busy: false })
      return
    }
    emit({ busy: true })
    readPlaceAlongside()
    let result: SpawnReadResult
    try {
      result = await options.read()
    } catch {
      result = { error: true }
    }
    if (!running) return
    if (result.error || !Array.isArray(result.data)) {
      if (hasLive) emit({ stale: true, busy: false })
      else emit({ feed: { state: "ready", spawns: [], sample: false }, lost: true, busy: false })
      return
    }
    const spawns = result.data as PossibleSpawn[]
    const keys = new Set(spawns.map(spawnKey))
    const changed = liveKeys !== null && !sameKeys(liveKeys, keys)
    const prev = liveKeys
    liveKeys = keys
    hasLive = true
    emit({
      feed: { state: "ready", spawns, sample: false },
      lastReadAt: options.now(),
      stale: false,
      lost: false,
      prevKeys: prev,
      changedAt: changed ? options.now() : state.changedAt,
      busy: false,
    })
  }

  function refresh(): Promise<void> {
    if (inFlight) return inFlight
    clear()
    inFlight = read().finally(() => {
      inFlight = null
      schedule()
    })
    return inFlight
  }

  return {
    start() {
      if (running) return
      running = true
      void refresh()
    },
    stop() {
      running = false
      clear()
    },
    refresh,
    getState: () => state,
  }
}
