import type { LedgerFilter } from "@/app/smartrotom/gobierno/_utils/viaria/board"

export type PlanLayer = "reports" | "works" | "signs"
export type PlanPick = { kind: "segment" | "node"; id: string }

/** What each section remembers while the tab of the browser lives: what is chosen and how the list is filtered. */
export interface ViariaState {
  plano: { pick: PlanPick | null; trip: { from: string | null; to: string | null } | null; layers: Record<PlanLayer, boolean> }
  vias: { roadId: string | null; open: boolean }
  senales: { key: string | null; filter: "all" | "signs" | "care"; open: boolean }
  conservacion: { key: string | null; filter: "open" | "work" | "closed"; open: boolean }
  historial: { filter: LedgerFilter; query: string }
}

export const INITIAL_STATE: ViariaState = {
  plano: { pick: null, trip: null, layers: { reports: true, works: true, signs: false } },
  vias: { roadId: null, open: false },
  senales: { key: null, filter: "all", open: false },
  conservacion: { key: null, filter: "open", open: false },
  historial: { filter: "all", query: "" },
}

/** What a new report starts from: a segment, "" for any, and the thing by the road it is about. */
export type ReportSeed = { segmentId: string; assetId: string | null }

/** From one section to a chosen thing in another. */
export type Goto = (
  to: { tab: "plano"; pick: PlanPick } | { tab: "vias"; roadId: string } | { tab: "senales"; key: string } | { tab: "conservacion"; key: string } | { tab: "new-report"; segmentId: string; assetId?: string },
) => void

/** The key of a sign that is being written and is not saved yet. */
export const NEW_SIGN = "sign:new"
