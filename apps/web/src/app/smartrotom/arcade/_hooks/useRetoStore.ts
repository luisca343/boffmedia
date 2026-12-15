"use client"

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { arcadeDayOf } from "../_utils/arcadeDay"
import {
  parseMarks,
  parseRetos,
  parseSquirdle,
  parseVoltorb,
  safeGet,
  storeKey,
  writeMark,
  writeReto,
  writeSquirdle,
  writeVoltorb,
  type MarkCandidate,
  type Marks,
  type RetoGame,
  type RetoStatus,
  type SquirdleFin,
  type SquirdleSave,
  type VoltorbSave,
  type StoreLike,
} from "../_utils/retoStore"
import { useArcadeUuid } from "./queries"

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

/** `localStorage`, or `null` where the browser blocks even reading it. Client only. */
function getStorage(): StoreLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

/** Same-tab writers call `notify`; another tab arrives as a `storage` event. */
function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith("smartrotom.arcade.")) listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

const SERVER_SNAPSHOT = ""

/**
 * The reto store as React state, for the signed-in player. `useSyncExternalStore` over one
 * string snapshot (the raw values joined), so React sees a stable value until
 * something really changed. The server snapshot is empty, and the Arcade day is read once
 * on mount (the 06:00 change while a page is open is out of scope), so `ready` is false
 * until the browser has answered. Signed out: nothing is read and every writer is a no-op.
 */
export function useRetoStore() {
  const uuid = useArcadeUuid()
  const [day, setDay] = useState<string | null>(null)

  useEffect(() => {
    setDay(arcadeDayOf(new Date()))
  }, [])

  const getSnapshot = useCallback(() => {
    if (!uuid) return SERVER_SNAPSHOT
    const storage = getStorage()
    return JSON.stringify([
      safeGet(storage, storeKey("retos", uuid)),
      safeGet(storage, storeKey("marks", uuid)),
      safeGet(storage, storeKey("squirdle", uuid)),
      safeGet(storage, storeKey("voltorb", uuid)),
    ])
  }, [uuid])

  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT)

  const { retos, marks, squirdle, voltorb } = useMemo(() => {
    const raw: (string | null)[] = snapshot ? JSON.parse(snapshot) : [null, null, null, null]
    const today = day ?? ""
    return {
      retos: parseRetos(raw[0], today),
      marks: parseMarks(raw[1]),
      squirdle: day ? parseSquirdle(raw[2], day) : null,
      voltorb: parseVoltorb(raw[3]),
    }
  }, [snapshot, day])

  const ready = day !== null
  const canWrite = Boolean(uuid) && ready

  const setReto = useCallback(
    (game: RetoGame, status: RetoStatus) => {
      if (!canWrite || !day) return
      if (writeReto(getStorage(), uuid, day, game, status)) notify()
    },
    [canWrite, day, uuid],
  )

  const setMark = useCallback(
    (candidate: MarkCandidate) => {
      if (!canWrite) return
      if (writeMark(getStorage(), uuid, candidate)) notify()
    },
    [canWrite, uuid],
  )

  const saveSquirdle = useCallback(
    (guesses: string[], fin: SquirdleFin | null) => {
      if (!canWrite || !day) return
      if (writeSquirdle(getStorage(), uuid, day, guesses, fin)) notify()
    },
    [canWrite, day, uuid],
  )

  const saveVoltorb = useCallback(
    (save: VoltorbSave) => {
      if (!canWrite) return
      if (writeVoltorb(getStorage(), uuid, save)) notify()
    },
    [canWrite, uuid],
  )

  return {
    /** The player's uuid, `null` when signed out (then nothing is stored). */
    uuid,
    /** The Arcade day key, `null` until the browser has answered. */
    day,
    ready,
    reto: (game: RetoGame): RetoStatus | undefined => (ready ? retos.games[game] : undefined),
    mark: <G extends keyof Omit<Marks, "v">>(game: G): Marks[G] => marks[game],
    squirdle: squirdle as SquirdleSave | null,
    /** The Gira Voltorb run saved in this browser, `null` when there is none. */
    voltorb: voltorb as VoltorbSave | null,
    setReto,
    setMark,
    saveSquirdle,
    saveVoltorb,
  }
}
