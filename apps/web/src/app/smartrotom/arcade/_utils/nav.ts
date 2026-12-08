import type { IconName } from "../_components/ui/Icon"

export type NavId = "hoy" | "racha" | "premios" | "ajustes"

export interface NavItem {
  id: NavId
  href: string
  /** Key under `arcade.nav` — label, aria-label and tooltip all read it. */
  labelKey: `nav.${NavId}`
  icon: IconName
}

const ROOT = "/smartrotom/arcade"

/** Four destinations. The hall of games is Hoy, so there is no Juegos item. */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: "hoy", href: ROOT, labelKey: "nav.hoy", icon: "Home" },
  { id: "racha", href: `${ROOT}/racha`, labelKey: "nav.racha", icon: "Calendar" },
  { id: "premios", href: `${ROOT}/loot`, labelKey: "nav.premios", icon: "Box" },
  { id: "ajustes", href: `${ROOT}/ajustes`, labelKey: "nav.ajustes", icon: "Gear" },
]

/** The four games that live inside the arcade. Their routes activate Hoy. */
export const GAME_SLUGS = ["squirdle", "voltorb", "typedoku", "puzle"] as const

const PREMIOS_SLUGS = ["loot", "coleccion", "entregas"]

/** Which nav item a pathname belongs to; `null` for anything outside the arcade. */
export function activeNavId(pathname: string | null | undefined): NavId | null {
  if (!pathname) return null
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  if (path === ROOT) return "hoy"
  if (!path.startsWith(`${ROOT}/`)) return null
  const slug = path.slice(ROOT.length + 1).split("/")[0]
  if (slug === "racha") return "racha"
  if (slug === "ajustes") return "ajustes"
  if (PREMIOS_SLUGS.includes(slug)) return "premios"
  if ((GAME_SLUGS as readonly string[]).includes(slug)) return "hoy"
  return null
}
