import { MOVILIDAD_PATH } from "@/app/smartrotom/movilidad/_utils/place"

export const EMPLEO_TABS = ["ofertas", "transporte", "contratos", "oficios"] as const
export type EmpleoTab = (typeof EMPLEO_TABS)[number]

/** Where the player is inside Empleo. `id` is a contract, a bus or the kind of an offer. */
export type EmpleoPlace = { tab: EmpleoTab; id: string | null; nuevo: boolean }

export function readEmpleo(params: { get: (name: string) => string | null }): EmpleoPlace {
  const tab = EMPLEO_TABS.find((key) => key === params.get("ver")) ?? "ofertas"
  const id = params.get("id")
  return { tab, id: id === "nuevo" ? null : id, nuevo: tab === "contratos" && id === "nuevo" }
}

export function empleoQuery(tab: EmpleoTab, id?: string | null): string {
  const q = new URLSearchParams()
  if (tab !== "ofertas") q.set("ver", tab)
  if (id) q.set("id", id)
  return q.size ? `?${q}` : ""
}

/** The sheet of the job under way, in Movilidad. */
export const JOB_HREF = `${MOVILIDAD_PATH}?ver=encargo`
