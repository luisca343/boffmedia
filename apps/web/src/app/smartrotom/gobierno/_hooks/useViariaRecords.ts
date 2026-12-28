"use client"

import { useCallback, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { GobiernoService, type ViariaAuditoriaPage, type ViariaAccionIncidenciaApi, type ViariaAccionObraApi, type ViariaAnomaliaApi } from "@/services/api/smartrotom/gobiernoService"
import { useCarteles } from "./queries"
import type { AssetKind, AssetState } from "../_types/viaria"
import type { RoadDraft } from "../_utils/viaria/roads"
import type { IssueDraft } from "../_utils/viaria/issues"
import type { WorkDraft } from "../_utils/viaria/works"
import { cartelDirection, type SignDraft } from "../_utils/viaria/signs"
import { apiErrorCode, assetStateToApi, incidentWriteOf, viaWriteOf, workWriteOf, type ViariaRecords } from "../_utils/viaria/apiMapper"

export const VIARIA_RECORDS_KEY = ["gob", "viaria", "records"] as const

/** A write's answer: the stable code on a failure (null for a message the server did not classify), never a text. */
export type WriteResult<T = unknown> = { ok: true; data: T } | { ok: false; code: string | null }

/** Something that stands by a road, as it is entered in the inventory. */
export interface AssetDraft {
  kind: AssetKind
  segmentId: string
  /** Percent of the segment from its start. */
  at: number
  facing: "ab" | "ba"
  signId: string | null
}

/** The records the Gobierno registers hold: vías, activos, incidencias, obras, carteles and the ledger of the red. */
export interface ViariaRecordsState {
  status: "loading" | "error" | "ready"
  records: ViariaRecords | null
  busy: boolean
  retry: () => void
  createRoad: (draft: RoadDraft) => Promise<WriteResult>
  updateRoad: (viaId: number, draft: RoadDraft, expectedRevision: string) => Promise<WriteResult>
  createAsset: (draft: AssetDraft, segmentKey: string) => Promise<WriteResult<{ id: number }>>
  setAssetState: (assetId: number, state: AssetState, expectedRevision: string) => Promise<WriteResult>
  withdrawAsset: (assetId: number, expectedRevision: string) => Promise<WriteResult>
  saveSign: (draft: SignDraft) => Promise<WriteResult<{ id: number }>>
  removeSign: (signId: number) => Promise<WriteResult>
  reportIncident: (draft: IssueDraft, segmentKey: string, anomaly: ViariaAnomaliaApi | null) => Promise<WriteResult<{ id: number }>>
  confirmIncidentCut: (incidentId: number, expectedRevision: string) => Promise<WriteResult>
  transitionIncident: (incidentId: number, action: ViariaAccionIncidenciaApi, expectedRevision: string) => Promise<WriteResult>
  scheduleWork: (draft: WorkDraft, segmentKey: string) => Promise<WriteResult<{ id: number }>>
  transitionWork: (workId: number, action: ViariaAccionObraApi, expectedRevision: string, reason?: string) => Promise<WriteResult>
}

/**
 * Reads and writes of the red viaria records through the Gobierno API. A write is refused while another one is in
 * flight (no double submit). A revision conflict reloads the records, so the next write carries the version the
 * server holds. Errors come back as the stable code the screens translate.
 */
export function useViariaRecords(opts: { registers: boolean; ledger: boolean }): ViariaRecordsState {
  const qc = useQueryClient()
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const carteles = useCarteles()

  const vias = useQuery({ queryKey: [...VIARIA_RECORDS_KEY, "vias"], queryFn: () => GobiernoService.viariaVias(), enabled: opts.registers })
  const activos = useQuery({ queryKey: [...VIARIA_RECORDS_KEY, "activos"], queryFn: () => GobiernoService.viariaActivos(), enabled: opts.registers })
  const incidencias = useQuery({ queryKey: [...VIARIA_RECORDS_KEY, "incidencias"], queryFn: () => GobiernoService.viariaIncidencias(), enabled: opts.registers })
  const obras = useQuery({ queryKey: [...VIARIA_RECORDS_KEY, "obras"], queryFn: () => GobiernoService.viariaObras(), enabled: opts.registers })
  const auditoria = useQuery({
    queryKey: [...VIARIA_RECORDS_KEY, "auditoria"],
    queryFn: () => GobiernoService.auditoria({ dep: "viaria", pageSize: 500 }) as Promise<ViariaAuditoriaPage>,
    enabled: opts.ledger,
  })

  const invalidate = useCallback(async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: VIARIA_RECORDS_KEY }), qc.invalidateQueries({ queryKey: ["gob", "carteles"] })])
  }, [qc])

  /** One write at a time. A success reloads what it changed; a conflict reloads too, so the next write is current. */
  const write = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<WriteResult<T>> => {
      if (inFlight.current) return { ok: false, code: "busy" }
      inFlight.current = true
      setBusy(true)
      try {
        const data = await fn()
        void invalidate()
        return { ok: true, data }
      } catch (error) {
        const code = apiErrorCode(error)
        if (code === "REVISION_CONFLICT") void invalidate()
        return { ok: false, code }
      } finally {
        inFlight.current = false
        setBusy(false)
      }
    },
    [invalidate],
  )

  const loadError = vias.isError || activos.isError || incidencias.isError || obras.isError || carteles.isError || (opts.ledger && auditoria.isError)
  const loading = (opts.registers && (vias.isPending || activos.isPending || incidencias.isPending || obras.isPending || carteles.isPending)) || (opts.ledger && auditoria.isPending)

  const records: ViariaRecords | null =
    loading || loadError
      ? null
      : {
          vias: vias.data ?? [],
          activos: activos.data ?? [],
          incidencias: incidencias.data ?? [],
          obras: obras.data ?? [],
          carteles: (carteles.data ?? []) as ViariaRecords["carteles"],
          auditoria: auditoria.data?.items ?? [],
        }

  return {
    status: loadError ? "error" : loading ? "loading" : "ready",
    records,
    busy,
    retry: () => void invalidate(),
    createRoad: (draft) => write(() => GobiernoService.viariaCreateVia(viaWriteOf(draft))),
    updateRoad: (viaId, draft, expectedRevision) => write(() => GobiernoService.viariaUpdateVia(viaId, { ...viaWriteOf(draft), expectedRevision })),
    createAsset: (draft, segmentKey) =>
      write(() =>
        GobiernoService.viariaCreateActivo({ type: draft.kind, segmentKey, positionPercent: draft.at, direction: draft.facing, signId: draft.signId === null ? null : Number(draft.signId) }) as Promise<{ id: number }>,
      ),
    saveSign: (draft) => {
      const body = {
        name: draft.name.trim(),
        highway: draft.roadCode.trim(),
        // `dist` travels as a number; the author comes from the session, never from here.
        destinations: draft.rows.map((r) => ({ dest: r.destination.trim(), dist: Number(r.distance), dir: cartelDirection(r.direction) })),
      }
      return write(() => (draft.id === null ? GobiernoService.createCartel(body) : GobiernoService.updateCartel(Number(draft.id), body)) as Promise<{ id: number }>)
    },
    removeSign: (signId) => write(() => GobiernoService.deleteCartel(signId)),
    setAssetState: (assetId, state, expectedRevision) => write(() => GobiernoService.viariaUpdateActivo(assetId, { state: assetStateToApi(state), expectedRevision })),
    withdrawAsset: (assetId, expectedRevision) => write(() => GobiernoService.viariaWithdrawActivo(assetId, expectedRevision)),
    reportIncident: (draft, segmentKey, anomaly) =>
      write(() => GobiernoService.viariaCreateIncidencia(incidentWriteOf(draft, segmentKey, anomaly)) as Promise<{ id: number }>),
    confirmIncidentCut: (incidentId, expectedRevision) => write(() => GobiernoService.viariaUpdateIncidencia(incidentId, { cutConfirmed: true, expectedRevision })),
    transitionIncident: (incidentId, action, expectedRevision) => write(() => GobiernoService.viariaTransitionIncidencia(incidentId, { action, expectedRevision })),
    scheduleWork: (draft, segmentKey) => write(() => GobiernoService.viariaCreateObra(workWriteOf(draft, segmentKey)) as Promise<{ id: number }>),
    transitionWork: (workId, action, expectedRevision, reason) =>
      write(() => GobiernoService.viariaTransitionObra(workId, { action, expectedRevision, ...(reason ? { reason } : {}) })),
  }
}
