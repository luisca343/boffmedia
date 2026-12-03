"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ToolAccessProvider as KitToolAccessProvider, useToolAccessView } from "@boffmedia/tool-kit"
import type { ToolAccessMap } from "@boffmedia/tool-access"
import { useViewerRoles } from "@/services/useBoffSession"
import { fetchToolAccessMap } from "@/services/api/boffmedia/toolAccessService"
import {
  TOOL_ACCESS_STALE_MS,
  shouldRefreshOnNavigation,
  toolAccessQueryKey,
} from "@/lib/query/toolAccess"

export { useToolAccessView }

/**
 * Provides the KIT's tool-access context (`@boffmedia/tool-kit`) so web listings
 * and package UIs read the same `{ access, roles }`.
 *
 * `initialAccess` comes from the server layout, so a disabled tool never flashes
 * in the first HTML; it is the query's initial data, so the first render uses it.
 * The group layout does not re-render on soft navigation, so the map is then kept
 * fresh client-side (stale after 60s, refetched on focus and on pathname change,
 * at most once per window). A failed refetch keeps the last map. Roles are
 * client-side and start undefined, which hides staff tools until the session
 * lands (fail-closed).
 */
export function ToolAccessProvider({
  initialAccess,
  children,
}: {
  initialAccess: ToolAccessMap | null
  children: React.ReactNode
}) {
  const viewerRoles = useViewerRoles()
  const roles = React.useMemo(() => (viewerRoles ? [...viewerRoles] : undefined), [viewerRoles])
  const queryClient = useQueryClient()
  const pathname = usePathname()
  const mountedAt = React.useRef(Date.now())

  const { data } = useQuery({
    queryKey: toolAccessQueryKey,
    queryFn: fetchToolAccessMap,
    initialData: initialAccess ?? undefined,
    initialDataUpdatedAt: mountedAt.current,
    staleTime: TOOL_ACCESS_STALE_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  })

  const firstPath = React.useRef(pathname)
  React.useEffect(() => {
    if (firstPath.current === pathname) return
    firstPath.current = pathname
    const state = queryClient.getQueryState(toolAccessQueryKey)
    if (shouldRefreshOnNavigation(state?.dataUpdatedAt ?? 0, Date.now())) {
      void queryClient.refetchQueries({ queryKey: toolAccessQueryKey })
    }
  }, [pathname, queryClient])

  return (
    <KitToolAccessProvider access={data ?? initialAccess ?? undefined} roles={roles}>
      {children}
    </KitToolAccessProvider>
  )
}
