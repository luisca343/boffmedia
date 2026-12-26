import type { Network, Segment } from "../../_types/viaria"

export interface RoadStop {
  nodeId: string
  /** Metres from the start of the line. */
  at: number
  /** The segment that goes on to the next stop, or null at the end. */
  next: string | null
}

export interface RoadLine {
  stops: RoadStop[]
  /** Metres from end to end. */
  length: number
  /** Segments of the road that lie off the line: a branch, or a piece that nothing joins to it. */
  apart: number
}

/**
 * A road drawn straight, from one end to the other, as the strip maps of old: the longest way over its own segments.
 * Where it goes through a town the streets have no code, so a street may join two of its pieces. It runs from west to
 * east. What is left out is counted.
 */
export function roadLine(net: Network, roadId: string): RoadLine {
  const own = net.segments.filter((s) => s.roadId === roadId)
  const joins = new Map<string, Segment[]>()
  const streets = net.segments.filter((s) => s.roadId === "")
  const ends = new Set(own.flatMap((s) => [s.from, s.to]))
  for (const s of [...own, ...streets]) for (const id of [s.from, s.to]) joins.set(id, [...(joins.get(id) ?? []), s])

  let best: { from: string; to: string; length: number; back: Map<string, Segment> } | null = null
  for (const from of ends) {
    const metres = new Map([[from, 0]])
    const back = new Map<string, Segment>()
    const pending = new Set([from])
    while (pending.size > 0) {
      const id = [...pending].reduce((a, b) => ((metres.get(b) ?? Infinity) < (metres.get(a) ?? Infinity) ? b : a))
      pending.delete(id)
      for (const s of joins.get(id) ?? []) {
        const other = s.from === id ? s.to : s.from
        const total = (metres.get(id) ?? 0) + s.length
        if (total >= (metres.get(other) ?? Infinity)) continue
        metres.set(other, total)
        back.set(other, s)
        pending.add(other)
      }
    }
    for (const [to, length] of metres) if (ends.has(to) && (!best || length > best.length)) best = { from, to, length, back }
  }
  if (!best) return { stops: [], length: 0, apart: 0 }

  const path: Segment[] = []
  const nodes = [best.to]
  for (let id = best.to; id !== best.from; ) {
    const s = best.back.get(id)
    if (!s) break
    path.unshift(s)
    id = s.from === id ? s.to : s.from
    nodes.unshift(id)
  }
  const x = (id: string) => net.nodes.find((n) => n.id === id)?.at.x ?? 0
  if (x(nodes[0]) > x(nodes[nodes.length - 1])) {
    nodes.reverse()
    path.reverse()
  }
  let at = 0
  const stops = nodes.map((nodeId, i): RoadStop => {
    const stop = { nodeId, at, next: path[i]?.id ?? null }
    at += path[i]?.length ?? 0
    return stop
  })
  return { stops, length: best.length, apart: own.length - path.filter((s) => s.roadId === roadId).length }
}
