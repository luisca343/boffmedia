"use client"

import { createLocalStore } from "./localStore"

export const CONSULTA_TABS = ["tipos", "movimientos", "habilidades"] as const
export type ConsultaTab = (typeof CONSULTA_TABS)[number]

/** A stored value back to a tab; anything else (wrong type, another case, a retired tab) is Tipos. */
export function parseConsultaTab(raw: unknown): ConsultaTab {
  return typeof raw === "string" && (CONSULTA_TABS as readonly string[]).includes(raw) ? (raw as ConsultaTab) : "tipos"
}

/** The last Consulta tab opened, so key 4 returns to it. Per browser, like the favourites. */
export const consultaTabStore = createLocalStore<ConsultaTab>("pk-dex:consulta-tab", "tipos", parseConsultaTab)

export function consultaHref(tab: ConsultaTab): string {
  return `/smartrotom/pokedex/${tab}`
}

export function useConsultaTab(): [ConsultaTab, (tab: ConsultaTab) => void] {
  return [consultaTabStore.use(), consultaTabStore.set]
}
