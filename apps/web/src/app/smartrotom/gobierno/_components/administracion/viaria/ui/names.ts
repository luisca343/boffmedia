import type { Network, Node, Segment } from "../../../../_types/viaria"

/** A segment read as a reviewer reads it: road code, then both ends. Admin views name every node. */
export function segmentTitle(net: Network, seg: Pick<Segment, "roadId" | "from" | "to">): string {
  const road = net.roads.find((r) => r.id === seg.roadId)
  const end = (id: string) => net.nodes.find((n) => n.id === id)?.name ?? id
  return `${road?.code ?? "—"} · ${end(seg.from)} – ${end(seg.to)}`
}

export const nodeLabel = (node: Pick<Node, "name" | "code">): string => (node.code ? `${node.name} (${node.code})` : node.name)
