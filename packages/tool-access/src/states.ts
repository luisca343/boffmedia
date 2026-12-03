/** Own access state of a tool. Ordered from most to least permissive. */
export const TOOL_ACCESS_STATES = ["enabled", "staff", "disabled"] as const
export type ToolAccessState = (typeof TOOL_ACCESS_STATES)[number]

/** Higher rank = more restrictive. */
export const ACCESS_RANK: Record<ToolAccessState, number> = {
  enabled: 0,
  staff: 1,
  disabled: 2,
}

export function mostRestrictive(a: ToolAccessState, b: ToolAccessState): ToolAccessState {
  return ACCESS_RANK[a] >= ACCESS_RANK[b] ? a : b
}
