"use client"

import { useMemo } from "react"
import type { WallStreamDto } from "@boffmedia/shared"
import { useWall } from "./queries"

/**
 * The wall's live streams grouped by Twitch category id (S-73): how many people
 * of the server are on air in each category. Empty while the wall is loading,
 * failed or empty, so the screens that read it simply draw nothing extra.
 */
export function useWallGames(): ReadonlyMap<string, WallStreamDto[]> {
  const live = useWall().data?.live
  return useMemo(() => {
    const byGame = new Map<string, WallStreamDto[]>()
    for (const s of live ?? []) {
      if (!s.gameId) continue
      const list = byGame.get(s.gameId)
      if (list) list.push(s)
      else byGame.set(s.gameId, [s])
    }
    return byGame
  }, [live])
}
