// The sample's recorrido: one work with closure, then an independent physical cut, then the work finished. Pure:
// the view runs these steps one by one and the Vitest runs the same list. Samples only.
import type { IssueDraft } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import type { Network, ViariaResult } from "@/app/smartrotom/gobierno/_types/viaria"
import { gbCommands } from "./gb-reducers"

/** The demo's one scheduled work («Renovación del firme»), which closes its own segment when started. */
export const RECORRIDO_WORK = "w0"

/** The cut is reported on the work's own segment but is not linked to the work: it has its own source and cause. */
export function recorridoCutDraft(net: Network): IssueDraft | null {
  const work = net.works.find((w) => w.id === RECORRIDO_WORK)
  if (!work) return null
  return { title: "Corte físico en el firme", priority: "urgent", segmentId: work.segmentId, assetId: null, detail: "Corte comprobado en el terreno.", cutConfirmed: true }
}

export interface RecorridoStep {
  id: "start" | "cut" | "finish"
  run: (net: Network) => ViariaResult
}

export const RECORRIDO_STEPS: readonly RecorridoStep[] = [
  { id: "start", run: (net) => gbCommands.transitionWork(net, RECORRIDO_WORK, "active") },
  {
    id: "cut",
    run: (net) => {
      const draft = recorridoCutDraft(net)
      return draft ? gbCommands.reportIssue(net, draft) : { ok: false, error: "not_found" }
    },
  },
  { id: "finish", run: (net) => gbCommands.transitionWork(net, RECORRIDO_WORK, "finished") },
]
