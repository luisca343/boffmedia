"use client"

import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { ImportHistoryResultDto } from "@boffmedia/shared"
import { rotomAuthedPOSTOrThrow } from "@/services/boffAPI"
import { clearDevice, readDevice } from "./deviceHistory"
import { IMPORT_FLAG_KEY, runHistoryImport } from "./historyImport"
import { mediaKeys } from "./mediaKeys"
import { useMediaIdentity } from "./useMediaIdentity"

const sessionFlag = {
  isSet: () => {
    try {
      return sessionStorage.getItem(IMPORT_FLAG_KEY) === "1"
    } catch {
      // No session storage: behave as if already tried, so a loop is impossible.
      return true
    }
  },
  set: () => {
    try {
      sessionStorage.setItem(IMPORT_FLAG_KEY, "1")
    } catch {
      // handled by isSet
    }
  },
}

/**
 * Moves the device history into the account, once per session, the first time a
 * player's screen loads (plan D-49). Mount it once per app shell. Nothing is
 * shown: the Historial page simply fills with the imported entries. A key stays
 * on the device until the API answers with `paused: false`.
 */
export function useHistoryImport() {
  const { kind, uuid } = useMediaIdentity()
  const qc = useQueryClient()
  useEffect(() => {
    if (kind !== "player") return
    let alive = true
    void runHistoryImport({
      read: readDevice,
      post: (items) => rotomAuthedPOSTOrThrow<ImportHistoryResultDto>("/media/history/import", { items }),
      removeKey: clearDevice,
      flag: sessionFlag,
      now: Date.now,
    }).then((outcome) => {
      if (alive && outcome.status !== "skipped" && outcome.status !== "nothing") {
        void qc.invalidateQueries({ queryKey: mediaKeys.historyRoot(uuid) })
      }
    })
    return () => {
      alive = false
    }
  }, [kind, uuid, qc])
}
