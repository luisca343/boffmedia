import type { AuditEntry, Network } from "../../_types/viaria"

/** Road code of the object an audit entry points at, or "" when the object has no road. Used by the search. */
export function roadCodeOf(net: Network, targetId: string): string {
  const roadById = new Map(net.roads.map((r) => [r.id, r.code] as const))
  const segment = net.segments.find((s) => s.id === targetId)
  if (segment) return roadById.get(segment.roadId) ?? ""
  const work = net.works.find((w) => w.id === targetId)
  if (work) return roadCodeOf(net, work.segmentId)
  const issue = net.issues.find((i) => i.id === targetId)
  if (issue) return roadCodeOf(net, issue.segmentId)
  const asset = net.assets.find((a) => a.id === targetId)
  if (asset) return roadCodeOf(net, asset.segmentId)
  const node = net.nodes.find((n) => n.id === targetId)
  if (node) return roadById.get(node.roadId) ?? ""
  if (net.roads.some((r) => r.id === targetId)) return roadById.get(targetId) ?? ""
  const sign = net.signs.find((s) => s.id === targetId)
  if (sign) return sign.roadCode
  return ""
}

/** Whether the object an entry points at still exists in the current network (the current ficha, not the history). */
export function objectExists(net: Network, targetId: string): boolean {
  return [net.segments, net.works, net.issues, net.assets, net.nodes, net.roads, net.signs, net.causes, net.roundabouts].some((list) =>
    list.some((x) => x.id === targetId),
  )
}

const fold = (s: string) => s.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "")

/**
 * Search over the fields the reviewer reads: the localized action, the reason, the actor, the object and its road.
 * An empty query keeps everything. `labelOf` is the caller's translation of an action.
 */
export function filterAudit(net: Network, entries: readonly AuditEntry[], query: string, labelOf: (action: string) => string): AuditEntry[] {
  const q = fold(query.trim())
  if (q === "") return [...entries]
  return entries.filter((e) => {
    const haystack = [labelOf(e.action), e.action, e.reason, e.actor, e.targetId, roadCodeOf(net, e.targetId)].map(fold).join(" ")
    return haystack.includes(q)
  })
}

/** Newest first, by version. A new array; the input is never reordered. */
export const newestFirst = (entries: readonly AuditEntry[]): AuditEntry[] => [...entries].sort((a, b) => b.version - a.version)

export interface Page<T> {
  items: T[]
  page: number
  pages: number
}

/** One page of a list, with the page clamped to the range that exists (an empty list has one empty page). */
export function pageOf<T>(items: readonly T[], page: number, size: number): Page<T> {
  const pages = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(Math.max(1, page), pages)
  return { items: items.slice((current - 1) * size, current * size), page: current, pages }
}
