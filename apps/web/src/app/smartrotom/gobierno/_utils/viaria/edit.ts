import type { ActionContext, AuditChange, Asset, AssetState, Network, Road, Sign, ViariaResult } from "../../_types/viaria"
import { diff, nextId, stale } from "./audit"
import { addCause, closingFor, removeCause } from "./causes"
import { openIssueForAsset } from "./issues"
import { announceableFor } from "./roundabout"

/**
 * One committed action over any part of the network. The mutation is pure; the version, the audit entry and
 * the stale-version check are handled here, so no edit is silent. Part A's `commit` covers the cause, issue,
 * work and asset patches; this one covers the rest (roads, signs, nodes, segments, roundabouts).
 */
export function applyAction(
  net: Network,
  mutate: (n: Network) => Network | null,
  action: string,
  targetId: string,
  ctx: ActionContext,
  changes: AuditChange[],
  expectedVersion?: number,
): ViariaResult {
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  const next = mutate(net)
  if (!next) return { ok: false, error: "invalid_input" }
  const version = net.version + 1
  const entry = { version, at: ctx.at, actor: ctx.actor, action, targetId, reason: ctx.reason ?? "", changes }
  return { ok: true, network: { ...next, version, audit: [...net.audit, entry] } }
}

/** Creates or replaces a road by id. The caller validates the code, name and speed first. */
export function saveRoad(net: Network, road: Road, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const before = net.roads.find((r) => r.id === road.id)
  const changes = before
    ? [...diff("code", before.code, road.code), ...diff("name", before.name, road.name), ...diff("category", before.category, road.category), ...diff("owner", before.owner, road.owner), ...diff("speed", speedText(before.requestedSpeed), speedText(road.requestedSpeed))]
    : [{ field: "name", before: null, after: road.code }]
  return applyAction(
    net,
    (n) => ({ ...n, roads: before ? n.roads.map((r) => (r.id === road.id ? road : r)) : [...n.roads, road] }),
    before ? "road.update" : "road.create",
    road.id,
    ctx,
    changes,
    expectedVersion,
  )
}

const speedText = (v: number | null) => (v === null ? null : `${v} km/h`)

/** Assigns a segment to a road. Roads descriptive ownership grants no permission, so nothing else moves. */
export function assignSegmentRoad(net: Network, segmentId: string, roadId: string, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const seg = net.segments.find((s) => s.id === segmentId)
  if (!seg) return { ok: false, error: "not_found" }
  if (!net.roads.some((r) => r.id === roadId)) return { ok: false, error: "not_found" }
  return applyAction(
    net,
    (n) => ({ ...n, segments: n.segments.map((s) => (s.id === segmentId ? { ...s, roadId } : s)) }),
    "segment.road",
    segmentId,
    ctx,
    diff("road", seg.roadId, roadId),
    expectedVersion,
  )
}

/** Shows or hides a node as an announced destination. Hiding keeps its traffic and geometry. */
export function setAdvertised(net: Network, nodeId: string, advertised: boolean, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const node = net.nodes.find((n) => n.id === nodeId)
  if (!node) return { ok: false, error: "not_found" }
  return applyAction(
    net,
    (n) => ({ ...n, nodes: n.nodes.map((x) => (x.id === nodeId ? { ...x, advertised } : x)) }),
    "node.advertised",
    nodeId,
    ctx,
    diff("advertised", String(node.advertised), String(advertised)),
    expectedVersion,
  )
}

/** Creates or replaces a sign by id. A sign withdrawn here leaves its inventory items pointing at nothing. */
export function saveSign(net: Network, sign: Sign, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const before = net.signs.find((s) => s.id === sign.id)
  const changes = before
    ? [...diff("name", before.name, sign.name), ...diff("road", before.roadCode, sign.roadCode), ...diff("rows", String(before.rows.length), String(sign.rows.length))]
    : [{ field: "name", before: null, after: sign.name }]
  return applyAction(
    net,
    (n) => ({ ...n, signs: before ? n.signs.map((s) => (s.id === sign.id ? sign : s)) : [...n.signs, sign] }),
    before ? "sign.update" : "sign.create",
    sign.id,
    ctx,
    changes,
    expectedVersion,
  )
}

export function withdrawSign(net: Network, signId: string, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const sign = net.signs.find((s) => s.id === signId)
  if (!sign) return { ok: false, error: "not_found" }
  return applyAction(net, (n) => ({ ...n, signs: n.signs.filter((s) => s.id !== signId) }), "sign.withdraw", signId, ctx, [
    { field: "name", before: sign.name, after: null },
  ], expectedVersion)
}

/**
 * Changes the state of an inventory item. A withdrawal is the same change to `removed`: the item and its
 * blocks stay in the file. A damaged or missing item opens at most one active report, and reuses it if it exists.
 */
export function changeAssetState(
  net: Network,
  assetId: string,
  state: AssetState,
  ctx: ActionContext,
  /** Title and detail of the report opened for a damaged or missing item. Localized by the caller, never here. */
  report: { title: string; detail: string },
  expectedVersion?: number,
): ViariaResult {
  const asset: Asset | undefined = net.assets.find((a) => a.id === assetId)
  if (!asset) return { ok: false, error: "not_found" }
  if (asset.state === state) return { ok: false, error: "invalid_transition" }
  const assets = net.assets.map((a) => (a.id === assetId ? { ...a, state } : a))
  const changes: AuditChange[] = diff("state", asset.state, state)
  let issues = net.issues
  const needsReport = (state === "damaged" || state === "missing") && !openIssueForAsset(net, assetId)
  if (needsReport) {
    const id = nextId("pi", net.issues.map((i) => i.id))
    issues = [...net.issues, { id, title: report.title, priority: "normal", segmentId: asset.segmentId, assetId, state: "pending", cutConfirmed: false, detail: report.detail }]
    changes.push({ field: "report", before: null, after: id })
  }
  const version = net.version + 1
  const entry = { version, at: ctx.at, actor: ctx.actor, action: `asset.${state}`, targetId: assetId, reason: ctx.reason ?? "", changes }
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  return { ok: true, network: { ...net, assets, issues, version, audit: [...net.audit, entry] } }
}

/**
 * Sets whether an arm of a roundabout is open. Closing it adds one cause owned by that roundabout (its
 * `sourceId`); reopening lifts only that cause. Closures of other origins on the same arm are left as they are.
 */
export function setArmOpen(net: Network, roundaboutId: string, armSegmentId: string, open: boolean, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const ring = net.roundabouts.find((r) => r.id === roundaboutId)
  if (!ring || !ring.arms.some((a) => a.segmentId === armSegmentId)) return { ok: false, error: "not_found" }
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  let result: ViariaResult
  if (open) {
    const own = net.causes.find((c) => c.segmentId === armSegmentId && c.kind === "manual" && c.sourceId === roundaboutId)
    if (!own) return { ok: false, error: "no_cause" }
    result = removeCause(net, own.id, ctx)
  } else {
    if (!ctx.reason?.trim()) return { ok: false, error: "invalid_input" }
    result = addCause(net, { segmentId: armSegmentId, kind: "manual", direction: "both", reason: ctx.reason, sourceId: roundaboutId }, ctx)
  }
  if (!result.ok) return result
  const after = result.network
  return { ok: true, network: withArm(after, roundaboutId, armSegmentId, closingFor(after, armSegmentId, "ab").length === 0 && closingFor(after, armSegmentId, "ba").length === 0) }
}

function withArm(net: Network, roundaboutId: string, armSegmentId: string, open: boolean): Network {
  return {
    ...net,
    roundabouts: net.roundabouts.map((r) =>
      r.id === roundaboutId ? { ...r, arms: r.arms.map((a) => (a.segmentId === armSegmentId ? { ...a, open } : a)) } : r,
    ),
  }
}

/**
 * Sets the destination an arm announces, or clears it. Only a visible node reachable through that arm can be
 * announced, so an arm can never point at a hidden name or at its own roundabout.
 */
export function setArmAnnounce(net: Network, roundaboutId: string, armSegmentId: string, nodeId: string | null, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const ring = net.roundabouts.find((r) => r.id === roundaboutId)
  const arm = ring?.arms.find((a) => a.segmentId === armSegmentId)
  if (!ring || !arm) return { ok: false, error: "not_found" }
  if (nodeId !== null && !announceableFor(net, roundaboutId, armSegmentId).some((n) => n.id === nodeId)) return { ok: false, error: "invalid_input" }
  const before = arm.announcedNodeId
  return applyAction(
    net,
    (n) => ({
      ...n,
      roundabouts: n.roundabouts.map((r) =>
        r.id === roundaboutId ? { ...r, arms: r.arms.map((a) => (a.segmentId === armSegmentId ? { ...a, announcedNodeId: nodeId } : a)) } : r,
      ),
    }),
    "arm.announce",
    armSegmentId,
    ctx,
    diff("announced", before, nodeId),
    expectedVersion,
  )
}
