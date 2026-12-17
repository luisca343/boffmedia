// The sample's pure command set for the Gobierno road views. No React, no I/O: every command is a domain
// reducer from gobierno/_utils/viaria, so the demo container and its Vitest run the same code. Samples only.
import type { ActionContext, AssetState, Direction, Network, Road, Sign, ViariaResult } from "@/app/smartrotom/gobierno/_types/viaria"
import type { IssueDraft } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import { addCause, removeCause } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { reopenIssue, reportAnomaly, reportIssue, resolveIssue, reviewIssue, confirmCut } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import { cancelWork, finishWork, pauseWork, resumeWork, scheduleWork, startWork, type WorkDraft } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import { assignSegmentRoad, changeAssetState, saveRoad, saveSign, setAdvertised, setArmAnnounce, setArmOpen, withdrawSign } from "@/app/smartrotom/gobierno/_utils/viaria/edit"

/** One fixed clock and actor for the whole sample, so its audit reads the same every time. */
export const DEMO_ACTOR = "Revisión · demo"
export const DEMO_AT = "2026-12-17T12:00:00"
const ctx = (reason?: string): ActionContext => ({ actor: DEMO_ACTOR, at: DEMO_AT, reason })

export const gbCommands = {
  closeSegment: (net: Network, segmentId: string, direction: Direction, reason: string): ViariaResult =>
    addCause(net, { segmentId, kind: "manual", direction, reason, sourceId: null }, ctx(reason)),

  /** Lifts every manual or legacy closure of a segment, one committed action each. */
  reopenSegment: (net: Network, segmentId: string, reason: string): ViariaResult => {
    let current: Network = net
    for (const c of net.causes.filter((x) => x.segmentId === segmentId && (x.kind === "manual" || x.kind === "legacy"))) {
      const r = removeCause(current, c.id, ctx(reason), current.version)
      if (!r.ok) return r
      current = r.network
    }
    return { ok: true, network: current }
  },

  scheduleWork: (net: Network, draft: WorkDraft): ViariaResult => scheduleWork(net, draft, ctx(draft.reason)),
  startWork: (net: Network, id: string): ViariaResult => startWork(net, id, ctx()),
  pauseWork: (net: Network, id: string): ViariaResult => pauseWork(net, id, ctx()),
  resumeWork: (net: Network, id: string): ViariaResult => resumeWork(net, id, ctx()),
  finishWork: (net: Network, id: string): ViariaResult => finishWork(net, id, ctx()),
  cancelWork: (net: Network, id: string): ViariaResult => cancelWork(net, id, ctx()),

  /** The one transition a control asks for; «en curso» from a paused work is a resume, not a start. */
  transitionWork: (net: Network, id: string, to: "active" | "paused" | "finished" | "cancelled"): ViariaResult => {
    const work = net.works.find((w) => w.id === id)
    if (!work) return { ok: false, error: "not_found" }
    if (to === "active") return work.state === "paused" ? resumeWork(net, id, ctx()) : startWork(net, id, ctx())
    if (to === "paused") return pauseWork(net, id, ctx())
    if (to === "finished") return finishWork(net, id, ctx())
    return cancelWork(net, id, ctx())
  },

  reportIssue: (net: Network, draft: IssueDraft): ViariaResult => reportIssue(net, draft, ctx(draft.detail || undefined)),
  reviewIssue: (net: Network, id: string): ViariaResult => reviewIssue(net, id, ctx()),
  resolveIssue: (net: Network, id: string): ViariaResult => resolveIssue(net, id, ctx()),
  reopenIssue: (net: Network, id: string): ViariaResult => reopenIssue(net, id, ctx()),
  confirmCut: (net: Network, id: string): ViariaResult => confirmCut(net, id, ctx()),
  reportAnomaly: (net: Network, assetId: string): ViariaResult => reportAnomaly(net, assetId, { title: `Elemento ${assetId}`, detail: "Parte abierto desde la inspección." }, ctx()),

  changeAssetState: (net: Network, assetId: string, state: AssetState): ViariaResult =>
    changeAssetState(net, assetId, state, ctx("Estado del elemento"), { title: `Elemento ${assetId} · ${state}`, detail: "Generado desde el inventario." }),
  assignRoad: (net: Network, segmentId: string, roadId: string): ViariaResult => assignSegmentRoad(net, segmentId, roadId, ctx()),
  saveRoad: (net: Network, road: Road): ViariaResult => saveRoad(net, road, ctx("Revisión de vía"), net.version),
  saveSign: (net: Network, sign: Sign): ViariaResult => saveSign(net, sign, ctx("Cartel guardado"), net.version),
  withdrawSign: (net: Network, signId: string): ViariaResult => withdrawSign(net, signId, ctx("Cartel retirado")),
  setAdvertised: (net: Network, nodeId: string, advertised: boolean): ViariaResult => setAdvertised(net, nodeId, advertised, ctx()),
  setArmOpen: (net: Network, roundaboutId: string, armId: string, open: boolean, reason: string): ViariaResult => setArmOpen(net, roundaboutId, armId, open, ctx(reason)),
  setArmAnnounce: (net: Network, roundaboutId: string, armId: string, nodeId: string | null): ViariaResult => setArmAnnounce(net, roundaboutId, armId, nodeId, ctx("Destino anunciado")),
}
