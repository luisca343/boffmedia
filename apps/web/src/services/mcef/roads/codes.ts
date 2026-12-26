import type { RoadView } from "@/services/mcef/mcefApi"

/** The letter of a road code. It decides the shield and the line, exactly as the signs in the world do. */
export type RoadKind = "W" | "N" | "R" | "S"

const CODE = /^([WNRS])-\d+$/

/** `W` for "W-1". Anything that is not a road code (a roundabout group, a free name) has no kind. */
export function roadKind(code: string | null | undefined): RoadKind | null {
  return (code?.match(CODE)?.[1] as RoadKind | undefined) ?? null
}

/**
 * The code of a link: the road it says it belongs to or, from a server that does not tell it, the one its two ends
 * agree on or the only one there is. Two different codes leave the link without one rather than guess.
 */
export function linkCode(view: Pick<RoadView, "nodes" | "links">, index: number): string | null {
  const codeOf = (i: number) => {
    const node = view.nodes[i]
    return [node?.code, node?.group].find((c) => roadKind(c)) ?? null
  }
  const link = view.links[index]
  if (!link) return null
  if (roadKind(link.via)) return link.via ?? null
  const a = codeOf(link.a)
  const b = codeOf(link.b)
  return a && b ? (a === b ? a : null) : (a ?? b)
}
