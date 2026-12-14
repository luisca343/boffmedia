import type { Tone } from "../_components/boletin"
import type { Parcela } from "../_types"
import { hrefOf } from "./boletinNav"

/** What the Mapa and the Catastro call a plot's state. `sin_registrar` is the API's fallback for a plot with no metadata row yet. */
export type PlotKey = "ocupada" | "vacante" | "subasta" | "embargada" | "sin_registrar"

export const PLOT_STATUSES = ["ocupada", "vacante", "subasta", "embargada"] as const

export function plotKey(p: Pick<Parcela, "status">): PlotKey {
  return (PLOT_STATUSES as readonly string[]).includes(p.status) ? (p.status as PlotKey) : "sin_registrar"
}

export const PLOT_TONE: Record<PlotKey, Tone> = { ocupada: "ok", vacante: "neu", subasta: "pend", embargada: "bad", sin_registrar: "neu" }

/** Fill of a plot on the map and in its legend: the same four paper tints. */
export const PLOT_FILL: Record<PlotKey, string> = {
  ocupada: "#CFE0D4",
  vacante: "#FFFDF7",
  subasta: "#F1DDA8",
  embargada: "#E9C9C2",
  sin_registrar: "#FFFDF7",
}

export const ZONA_KINDS = ["residencial", "agricola", "comercial", "civico", "industrial"] as const

const ZONA_INK: Record<string, string> = {
  residencial: "#2B5599",
  agricola: "#1D6B47",
  comercial: "#7D6220",
  civico: "#862F4E",
  industrial: "#9A4E27",
}

/** The outline colour of a zone kind; a kind the server invented gets the neutral ink. */
export const zonaInk = (kind: string): string => ZONA_INK[kind] ?? "#57523F"

/** The towns that have a plot, in alphabetical order of their raw name. */
export function townsOf(plots: readonly Pick<Parcela, "town">[]): string[] {
  return [...new Set(plots.map((p) => p.town))].sort()
}

export type PlotFilter = { town: string; status: PlotKey | "todas"; q: string }

/** Town, state and a search over the plot number or the owner's name. «todos» / «todas» / empty mean no filter. */
export function filterPlots<T extends Pick<Parcela, "town" | "status" | "number" | "owner">>(plots: readonly T[], f: PlotFilter): T[] {
  const q = f.q.trim().toLowerCase()
  return plots.filter((p) => {
    if (f.town !== "todos" && p.town !== f.town) return false
    if (f.status !== "todas" && plotKey(p) !== f.status) return false
    if (!q) return true
    return String(p.number).includes(q) || (p.owner?.username ?? "").toLowerCase().includes(q)
  })
}

/** Why an action on the ficha is closed by the plot's own state; null when the plot allows it. Keys of `catastro.locks`. */
export type PlotLock = "reassignAuction" | "occupied" | "hasAuction" | "unregistered" | "alreadySeized" | "cancelAuction" | "alreadyVacant"

export type PlotLocks = { reassign: PlotLock | null; convoke: PlotLock | null; seize: PlotLock | null; free: PlotLock | null }

export function plotLocks(p: Pick<Parcela, "id" | "status" | "owner">): PlotLocks {
  const sub = p.status === "subasta"
  const emb = p.status === "embargada"
  const vac = !p.owner && !sub && !emb
  return {
    reassign: sub ? "reassignAuction" : null,
    convoke: sub ? "hasAuction" : p.owner ? "occupied" : p.id == null ? "unregistered" : null,
    seize: sub ? "cancelAuction" : emb ? "alreadySeized" : null,
    free: sub ? "cancelAuction" : vac ? "alreadyVacant" : null,
  }
}

/** The kit's `/mapa?id=` deep link to a plot. */
export const plotHref = (regionId: string): string => `${hrefOf("mapa")}?id=${encodeURIComponent(regionId)}`
