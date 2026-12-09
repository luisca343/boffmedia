"use client"

import { useQuery } from "@tanstack/react-query"
import type { Region } from "@boffmedia/shared"
import { wingullGETOrThrow } from "@/services/boffAPI"

/**
 * The world's WorldGuard regions — the shape of every town, plot and protected area. Static
 * for a session, and purely decorative: if the call fails the map simply has no landmass,
 * so it never blocks the screen that draws it.
 */
export function useRegions() {
  return useQuery({
    queryKey: ["smartrotom", "regions"] as const,
    queryFn: () => wingullGETOrThrow<Region[]>("/regions"),
    staleTime: Infinity,
    retry: false,
  })
}
