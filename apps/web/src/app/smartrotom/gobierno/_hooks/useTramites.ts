"use client"

import { useMemo } from "react"
import type { TramiteApelacion, TramiteAviso, TramiteDenuncia, TramiteMulta, Tramites } from "../_types"
import { withFineStatus } from "../_utils/appeal"
import { isLate } from "../_components/sede/tramiteMeta"
import { useTramitesQuery } from "./queries"

export type TramiteItem =
  | { key: string; kind: "multa"; code: string; status: string; createdAt: string; toAct: boolean; raw: TramiteMulta }
  | { key: string; kind: "denuncia"; code: string; status: string; createdAt: string; toAct: boolean; raw: TramiteDenuncia }
  | { key: string; kind: "apelacion"; code: string; status: string; createdAt: string; toAct: boolean; raw: TramiteApelacion }
  | { key: string; kind: "aviso"; code: string; status: string; createdAt: string; toAct: boolean; raw: TramiteAviso }

/** A fine the citizen still has to pay (a fine under appeal does not expire and is not paid meanwhile). Reports and appeals are followed, never acted on. */
export const isToPay = (m: Pick<TramiteMulta, "status">) => m.status === "pending"

const stamp = (value: unknown) => (typeof value === "string" ? value : "")
const byNewest = (a: TramiteItem, b: TramiteItem) => Date.parse(b.createdAt) - Date.parse(a.createdAt)

/** One list: fines to pay first (overdue ones on top), then everything else, newest first inside each group. */
export function toTramiteItems(data: Tramites | undefined, now: number = Date.now()): TramiteItem[] {
  if (!data) return []
  const appealOf = new Map(data.apelaciones.map((a) => [a.multaId, a.status]))
  const multas = data.multas.map((m) => withFineStatus(m, appealOf.get(m.id)))
  const items: TramiteItem[] = [
    ...multas.map((raw): TramiteItem => ({ key: `multa:${raw.id}`, kind: "multa", code: raw.code, status: raw.status, createdAt: stamp(raw.createdAt), toAct: isToPay(raw), raw })),
    ...data.denuncias.map((raw): TramiteItem => ({ key: `denuncia:${raw.id}`, kind: "denuncia", code: raw.code, status: raw.status, createdAt: stamp(raw.createdAt), toAct: false, raw })),
    ...data.apelaciones.map((raw): TramiteItem => ({ key: `apelacion:${raw.id}`, kind: "apelacion", code: raw.code, status: raw.status, createdAt: stamp(raw.createdAt), toAct: false, raw })),
    ...(data.avisos ?? []).map((raw): TramiteItem => ({ key: `aviso:${raw.id}`, kind: "aviso", code: raw.code, status: raw.status, createdAt: stamp(raw.createdAt), toAct: false, raw })),
  ]
  const overdue = (i: TramiteItem) => i.kind === "multa" && isLate(i.raw, now)
  const toAct = items.filter((i) => i.toAct).sort((a, b) => Number(overdue(b)) - Number(overdue(a)) || byNewest(a, b))
  const rest = items.filter((i) => !i.toAct).sort(byNewest)
  return [...toAct, ...rest]
}

/** The caller's own fines, reports, appeals and sightings (GET gobierno/me/tramites). */
export function useTramites() {
  const query = useTramitesQuery()
  const items = useMemo(() => toTramiteItems(query.data), [query.data])
  return {
    items,
    /** Items waiting on the citizen: the sidebar badge. */
    toActCount: items.filter((i) => i.toAct).length,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}
