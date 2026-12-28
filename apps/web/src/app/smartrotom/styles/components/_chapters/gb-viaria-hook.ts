// The desk of «Red viaria» for the catalogue, in memory only: each order is a pure reducer from gb-reducers.ts and
// nothing is sent anywhere. NEVER import from production code.
import { useState } from "react"
import type { Done, ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import type { Network, Point, ViariaErrorCode, ViariaResult } from "@/app/smartrotom/gobierno/_types/viaria"
import { canLift } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { removeCause } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { openIssueForAsset } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import { signFromDraft } from "@/app/smartrotom/gobierno/_utils/viaria/signs"
import { GB_DEMO } from "./gb-demo"
import { DEMO_ACTOR, DEMO_AT, gbCommands } from "./gb-reducers"

/** The sample of the 84 prototype, eight times larger so its distances read like the world's. */
const SCALE = 8
const far = (p: Point): Point => ({ x: Math.round((p.x - 480) * SCALE), z: Math.round((p.z - 420) * SCALE) })
const base = GB_DEMO.network
export const GB_ROADS: Network = {
  ...base,
  nodes: base.nodes.map((n) => ({ ...n, at: far(n.at) })),
  segments: base.segments.map((s) => ({ ...s, length: s.length * SCALE, samples: s.samples.map(far) })),
  signs: base.signs.map((s) => ({ ...s, rows: s.rows.map((r) => ({ ...r, distance: r.distance * SCALE })) })),
}

/** Messages for the sample only. Production words these from its own locale files. */
const REFUSED: Record<ViariaErrorCode, string> = {
  not_found: "No se encuentra el elemento: puede haberse retirado.",
  invalid_transition: "Ese cambio no es válido en el estado actual.",
  blocked_by_work: "Hay una obra vinculada sin terminar.",
  no_cause: "No hay ninguna causa propia que levantar.",
  invalid_input: "Faltan datos o el motivo está vacío.",
  stale_version: "La red cambió desde que se abrió. Revisa antes de confirmar.",
}

/** One network per sample: what is done in one is never seen in another. */
export function useDemoDesk(over: Partial<ViariaDesk> = {}): ViariaDesk {
  const [net, setNet] = useState<Network>(GB_ROADS)

  async function order<T = null>(result: ViariaResult, data: (next: Network) => T): Promise<Done<T>> {
    if (!result.ok) return { ok: false, message: REFUSED[result.error] }
    setNet(result.network)
    return { ok: true, data: data(result.network) }
  }
  const nothing = () => null
  const last = (list: { id: string }[]) => list[list.length - 1]?.id ?? ""

  return {
    net,
    live: true,
    canClose: true,
    locked: null,
    busy: false,
    unplaced: 0,
    pending: [],
    retryPending: async () => ({ ok: true, data: null }),
    closeSegment: (id, direction, reason) => order(gbCommands.closeSegment(net, id, direction, reason), nothing),
    reopenSegment: (_, causeId) => {
      const cause = net.causes.find((c) => c.id === causeId)
      return order(cause && canLift(net, cause) ? removeCause(net, causeId, { actor: DEMO_ACTOR, at: DEMO_AT }, net.version) : { ok: false, error: "no_cause" }, nothing)
    },
    saveRoad: (id, d) =>
      order(gbCommands.saveRoad(net, { id: id ?? `road:${d.code}`, code: d.code.trim().toUpperCase(), name: d.name.trim(), category: d.category, owner: d.owner, requestedSpeed: d.speed ? Number(d.speed) : null }), nothing),
    saveSign: (d) => {
      const id = d.id ?? String(Math.max(0, ...net.signs.map((s) => Number(s.id))) + 1)
      return order(gbCommands.saveSign(net, signFromDraft(d, id)), () => id)
    },
    removeSign: (id) => order(gbCommands.withdrawSign(net, id), nothing),
    addAsset: (d) => {
      const id = String(Math.max(0, ...net.assets.map((a) => Number(a.id))) + 1)
      return order({ ok: true, network: { ...net, assets: [...net.assets, { ...d, id, state: "operational" }] } }, () => id)
    },
    setAssetState: (id, state) => order(gbCommands.changeAssetState(net, id, state), (next) => openIssueForAsset(next, id)?.id ?? null),
    withdrawAsset: (id) => order(gbCommands.changeAssetState(net, id, "removed"), nothing),
    report: (d) => order(gbCommands.reportIssue(net, d), (next) => last(next.issues)),
    advanceIssue: (id, to) => order(to === "review" ? gbCommands.reviewIssue(net, id) : to === "resolved" ? gbCommands.resolveIssue(net, id) : gbCommands.reopenIssue(net, id), nothing),
    confirmCut: (id) => order(gbCommands.confirmCut(net, id), nothing),
    scheduleWork: (d) => order(gbCommands.scheduleWork(net, d), (next) => last(next.works)),
    moveWork: (id, to) => order(gbCommands.transitionWork(net, id, to), nothing),
    ...over,
  }
}
