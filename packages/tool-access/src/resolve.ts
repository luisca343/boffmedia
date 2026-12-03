import { STAFF_ROLE, TOOL_ACCESS_CATALOG, getCatalogEntry, type ToolId } from "./catalog"
import { mostRestrictive, type ToolAccessState } from "./states"

/** OWN state per tool id (overrides only, or a full list). */
export type ToolAccessMap = Partial<Record<ToolId, ToolAccessState>>

export interface ToolAccessEntry {
  toolId: ToolId
  parentId: ToolId | null
  /** Own state (override or default). */
  state: ToolAccessState
  defaultState: ToolAccessState
  overridden: boolean
  effectiveState: ToolAccessState
}

/** Own state: override, else catalog default; unknown ids fail closed. */
export function ownAccess(id: string, map?: ToolAccessMap | null): ToolAccessState {
  const entry = getCatalogEntry(id)
  if (!entry) return "disabled"
  return (map as Record<string, ToolAccessState | undefined> | null | undefined)?.[id] ?? entry.defaultAccess
}

/** Most restrictive own state along the id -> parent chain. */
export function resolveEffectiveAccess(id: string, map?: ToolAccessMap | null): ToolAccessState {
  let state: ToolAccessState = "enabled"
  let current: string | undefined = id
  const seen = new Set<string>()
  while (current && !seen.has(current)) {
    seen.add(current)
    const entry = getCatalogEntry(current)
    if (!entry) return "disabled"
    state = mostRestrictive(state, ownAccess(current, map))
    current = entry.parent
  }
  return state
}

export function canViewerAccessTool(
  id: string,
  viewer: { access?: ToolAccessMap | null; roles?: readonly string[] | null },
): boolean {
  const effective = resolveEffectiveAccess(id, viewer.access)
  if (effective === "enabled") return true
  if (effective === "staff") return !!viewer.roles?.includes(STAFF_ROLE)
  return false
}

/** Builds the own-state map from a GET payload. Unknown ids are ignored. */
export function toAccessMap(
  entries: ReadonlyArray<{ toolId: string; state: ToolAccessState }> | null | undefined,
): ToolAccessMap {
  const map: ToolAccessMap = {}
  if (!entries) return map
  const known = new Set<string>(TOOL_ACCESS_CATALOG.map((e) => e.id))
  for (const e of entries) {
    if (known.has(e.toolId)) map[e.toolId as ToolId] = e.state
  }
  return map
}
