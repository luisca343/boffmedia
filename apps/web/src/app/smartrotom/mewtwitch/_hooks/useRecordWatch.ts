"use client"

import { useCallback } from "react"
import { useSession } from "next-auth/react"
import { recordDevice } from "@/components/smartrotom/behavior/media/deviceHistory"
import { useRecordHistory } from "@/components/smartrotom/behavior/media/libraryQueries"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"

/** What a visit needs to be shown on this device's own history page (the account stores ids only). */
export interface WatchSnapshot {
  /** Stream id for a live visit, clip slug, or VOD id: the key the device list de-duplicates on. */
  id: string
  kind: "live" | "clip" | "vod"
  login: string
  name: string
  title: string
  avatar?: string
}

/**
 * Records one visit in the right place (S-85): a player's goes to the account
 * history (the API answers `paused` and writes nothing while history is
 * paused), everybody else's to this device, as the first phase did. `ready` is
 * false while the session is still loading, so a player's visit is not written
 * to the device by mistake. The account id of a live visit is the channel login,
 * of a clip its slug, of a VOD its numeric id.
 */
export function useRecordWatch() {
  const { status } = useSession()
  const { kind } = useMediaIdentity()
  const { mutate } = useRecordHistory()
  const ready = status !== "loading"
  const record = useCallback(
    (snapshot: WatchSnapshot) => {
      if (kind === "player") {
        mutate({
          provider: "twitch",
          itemKind: snapshot.kind === "live" ? "stream" : snapshot.kind === "vod" ? "video" : "clip",
          itemId: snapshot.kind === "live" ? snapshot.login.toLowerCase() : snapshot.id,
        })
      } else {
        recordDevice("twitch", { ...snapshot })
      }
    },
    [kind, mutate],
  )
  return { record, ready, identity: kind }
}
