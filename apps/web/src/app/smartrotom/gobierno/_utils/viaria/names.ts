import type { Network, Node, Segment } from "../../_types/viaria"

/**
 * What a junction is called on this desk. A place has its name; a roundabout or a crossing nobody named is told by
 * the roads that meet there. The words around it («Rotonda», «Cruce») belong to the screen.
 */
export type NodeName = { kind: "place"; name: string } | { kind: "roundabout" | "crossing"; codes: string[] }

const ORDER = "WNRS"
export const byCode = (a: string, b: string) => {
  const rank = (c: string) => (ORDER.indexOf(c[0]) + 1 || 9)
  return rank(a) - rank(b) || a.localeCompare(b, "es", { numeric: true })
}

export const roadCode = (net: Network, roadId: string): string => net.roads.find((r) => r.id === roadId)?.code ?? ""

/** The codes of the roads that meet at a node, main ones first. */
export function codesAt(net: Network, nodeId: string): string[] {
  const codes = net.segments.filter((s) => s.from === nodeId || s.to === nodeId).map((s) => roadCode(net, s.roadId))
  return [...new Set(codes.filter(Boolean))].sort(byCode)
}

export function nodeName(net: Network, node: Node): NodeName {
  if (node.advertised && node.name.trim()) return { kind: "place", name: node.name.trim() }
  return { kind: node.roundabout ? "roundabout" : "crossing", codes: codesAt(net, node.id) }
}

/** The two ends of a segment, in its own order. */
export function endsOf(net: Network, seg: Pick<Segment, "from" | "to">): [NodeName, NodeName] {
  const end = (id: string): NodeName => {
    const node = net.nodes.find((n) => n.id === id)
    return node ? nodeName(net, node) : { kind: "crossing", codes: [] }
  }
  return [end(seg.from), end(seg.to)]
}
