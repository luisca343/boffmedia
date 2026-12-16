import type { RoadView } from "@/services/mcef/mcefApi"

export type Itinerary = { distance: number; nodes: number[]; links: number[] }

// Keep the edge index: two roads with the same endpoints can have different lengths and closures.
export function shortestRoute(view: RoadView, from: number, to: number, omit = -1): Itinerary | null {
  if (!view.nodes[from] || !view.nodes[to]) return null
  const adjacent = view.nodes.map(() => [] as number[])
  view.links.forEach((e, i) => {
    if (i === omit || e.closed || e.broken || !Number.isFinite(e.length) || e.length < 0) return
    adjacent[e.a].push(i)
    adjacent[e.b].push(i)
  })
  const distances = view.nodes.map(() => Infinity)
  const previous = view.nodes.map(() => -1)
  const queue = new Set([from])
  distances[from] = 0
  while (queue.size) {
    let current = -1
    for (const id of queue) if (current < 0 || distances[id] < distances[current]) current = id
    if (current === to) break
    queue.delete(current)
    for (const index of adjacent[current]) {
      const e = view.links[index]
      const next = e.a === current ? e.b : e.a
      const candidate = distances[current] + e.length
      if (distances[next] <= candidate) continue
      distances[next] = candidate
      previous[next] = index
      queue.add(next)
    }
  }
  if (!Number.isFinite(distances[to])) return null
  const nodes = [to],
    links: number[] = []
  for (let id = to; id !== from; ) {
    const index = previous[id]
    const e = view.links[index]
    links.push(index)
    id = e.a === id ? e.b : e.a
    nodes.push(id)
  }
  return { distance: distances[to], nodes: nodes.reverse(), links: links.reverse() }
}
