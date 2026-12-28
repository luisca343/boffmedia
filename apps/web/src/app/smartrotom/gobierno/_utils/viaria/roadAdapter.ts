import type { RoadCause, RoadLink, RoadNode, RoadView } from "@/services/mcef/mcefApi"
import type { Cause, CauseKind, Direction, Network, Node, Road, Roundabout, Segment } from "../../_types/viaria"
import { parseCauseSource } from "./closure"

/**
 * The real network of Wingull Roads, mapped to the domain. Pure: no I/O, no React.
 *
 * Roads publishes no categories, owners, assets, signs, works, issues or history. Those fields are empty here, and
 * the views that need them stay disabled until their own source exists. Identifiers are positional for nodes and
 * links; causes keep the id the server assigned, which is what a removal names.
 */
export interface RoadMap {
  net: Network
  /** The Roads key of each segment, or none when the server does not publish one for it. */
  keys: ReadonlyMap<string, string>
  /** False on a server before SL5: no causes are published, so restriction ops are not offered. */
  causes: boolean
  /** Revision the next restriction op must carry. */
  revision: number
}

export const nodeIdOf = (index: number) => `n${index}`
export const segmentIdOf = (index: number) => `s${index}`

const KINDS: readonly CauseKind[] = ["manual", "work", "issue", "cut", "legacy"]

/** An unknown kind is read as `legacy`: it closes the link and is never removed by a reopening. */
function kindOf(kind: string): CauseKind {
  return (KINDS as readonly string[]).includes(kind) ? (kind as CauseKind) : "legacy"
}

/** `AB` is from link.a to link.b, the segment's own orientation. Anything else closes both ways. */
function directionOf(direction: string): Direction {
  if (direction === "AB") return "ab"
  if (direction === "BA") return "ba"
  return "both"
}

/**
 * The work or incident a cause belongs to, read from the marker at the start of its reason («obra #12 · …»). Roads
 * assigns cause ids itself, so this marker is the only link back; finishing a work finds its own cause through it.
 * The marker counts only on a cause of the same kind, so a hand-made closure that quotes «obra #12» is never taken
 * for that work's. Players get no reason in the view, so for them every cause stays unlinked, which is correct.
 */
function sourceIdOf(kind: CauseKind, reason: string): string | null {
  const source = parseCauseSource(reason)
  return source && source.kind === kind ? source.sourceId : null
}

function causeOf(c: RoadCause, segmentId: string): Cause {
  const kind = kindOf(c.kind)
  return { id: c.id, kind, segmentId, direction: directionOf(c.direction), reason: c.reason, by: "", sourceId: sourceIdOf(kind, c.reason) }
}

/** A link with no published causes but `closed` set (an older server): one legacy cause that shuts both ways. */
function legacyCause(segmentId: string): Cause {
  return { id: `legacy:${segmentId}`, kind: "legacy", segmentId, direction: "both", reason: "", by: "", sourceId: null }
}

/** The inspection cut of a link that publishes `broken` without a cut cause. It blocks both ways. */
function brokenCause(segmentId: string): Cause {
  return { id: `broken:${segmentId}`, kind: "cut", segmentId, direction: "both", reason: "", by: "", sourceId: null }
}

function keyOf(link: RoadLink): string | undefined {
  return link.key ?? link.causes?.find((c) => c.key)?.key
}

/** A junction's inner name («J9»). It names no road, so it never becomes one. */
const JUNCTION = /^J\d+$/

export function roadViewToMap(view: RoadView): RoadMap {
  const roads = new Map<string, Road>()
  // A server that tells the road of each link is believed; the groups of the nodes are only the older hint.
  const told = view.links.some((l) => l.via)
  const roadOf = (code: string, name: string): string => {
    if (!code || JUNCTION.test(code)) return ""
    const id = `road:${code}`
    if (!roads.has(id)) roads.set(id, { id, code, name, category: "rural", owner: "teras", requestedSpeed: null })
    return id
  }
  const nodes: Node[] = view.nodes.map((n: RoadNode, index: number) => {
    const roadId = told ? "" : roadOf(n.group, n.road)
    return {
      id: nodeIdOf(index),
      // A hidden junction carries no name: the view never shows one.
      name: n.advertised ? n.label : "",
      code: n.code,
      roadId,
      at: { x: n.cell.x, z: n.cell.z },
      advertised: n.advertised,
      roundabout: n.junctionType === "roundabout",
    }
  })

  const keys = new Map<string, string>()
  const segments: Segment[] = []
  const causes: Cause[] = []
  view.links.forEach((link, index) => {
    const id = segmentIdOf(index)
    const from = nodeIdOf(link.a)
    const to = nodeIdOf(link.b)
    const roadId = told ? roadOf(link.via ?? "", "") : nodes[link.a]?.roadId || nodes[link.b]?.roadId || ""
    segments.push({
      id,
      roadId,
      from,
      to,
      length: link.length,
      samples: pairs(link.path),
    })
    const key = keyOf(link)
    if (key) keys.set(id, key)
    if (Array.isArray(link.causes)) causes.push(...link.causes.map((c) => causeOf(c, id)))
    else if (link.closed) causes.push(legacyCause(id))
    // A physical cut from inspection arrives as `broken` on the link. Not a restriction: never liftable here.
    const hasCut = causes.some((c) => c.segmentId === id && c.kind === "cut")
    if (link.broken && !hasCut) causes.push(brokenCause(id))
  })

  const net: Network = {
    version: view.revision ?? 0,
    roads: [...roads.values()],
    nodes,
    segments,
    causes,
    roundabouts: roundaboutsOf(nodes, segments, causes),
    assets: [],
    signs: [],
    issues: [],
    works: [],
    audit: [],
  }
  return {
    net,
    keys,
    causes: view.links.every((l) => Array.isArray(l.causes)),
    revision: view.revision ?? 0,
  }
}

function pairs(path: number[]): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = []
  for (let i = 0; i + 1 < path.length; i += 2) out.push({ x: path[i], z: path[i + 1] })
  return out
}

/**
 * One ring per roundabout node. An arm is open when no closing cause applies to it in either direction: a cut
 * leaves it standing (the arm still exists physically), so only the closing kinds count.
 */
function roundaboutsOf(nodes: Node[], segments: Segment[], causes: Cause[]): Roundabout[] {
  return nodes
    .filter((n) => n.roundabout)
    .map((hub) => ({
      id: `rb:${hub.id}`,
      nodeId: hub.id,
      arms: segments
        .filter((s) => s.from === hub.id || s.to === hub.id)
        .map((s) => ({
          segmentId: s.id,
          open: !causes.some((c) => c.segmentId === s.id && c.kind !== "cut"),
          announcedNodeId: null,
        })),
    }))
}
