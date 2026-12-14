import type { IconName } from "../_components/boletin/Icon"

// The three area item lists of the Boletín shell. An item exists only from the slice its screen
// ships (no dead links); each slice adds its rows and deletes its LEGACY_TOOLS rows.

export const GOBIERNO_ROOT = "/smartrotom/gobierno"

export type Area = "sede" | "despacho" | "administracion"

export type BoletinNavItem = {
  id: string
  /** Route segment under /smartrotom/gobierno. `""` is the Portada. */
  slug: string
  /** Key under `boletin.nav`. */
  labelKey: string
  icon: IconName
  /** Which count feeds this item's badge, if any. */
  badge?: "tramites" | "bandeja"
}

export const SEDE_ITEMS: readonly BoletinNavItem[] = [
  { id: "portada", slug: "", labelKey: "portada", icon: "portada" },
  { id: "tramites", slug: "tramites", labelKey: "tramites", icon: "tramites", badge: "tramites" },
  { id: "tablon", slug: "tablon", labelKey: "tablon", icon: "tablon" },
  { id: "sebusca", slug: "se-busca", labelKey: "sebusca", icon: "sebusca" },
  { id: "subastas", slug: "subastas", labelKey: "subastas", icon: "subastas" },
  { id: "eventos", slug: "eventos", labelKey: "eventos", icon: "eventos" },
  { id: "consultas", slug: "consultas", labelKey: "consultas", icon: "consultas" },
  { id: "normativa", slug: "normativa", labelKey: "normativa", icon: "normativa" },
]

export const DESPACHO_ITEMS: readonly BoletinNavItem[] = [
  { id: "bandeja", slug: "despacho/bandeja", labelKey: "bandeja", icon: "bandeja", badge: "bandeja" },
  { id: "casos", slug: "despacho/casos", labelKey: "casos", icon: "casos" },
  { id: "publicar", slug: "despacho/publicar", labelKey: "publicar", icon: "publicar" },
]

/** Administración's screens ship in the last slice; until then the area has no entry point. */
export const ADMIN_ITEMS: readonly BoletinNavItem[] = []

export const ITEMS_BY_AREA: Record<Area, readonly BoletinNavItem[]> = {
  sede: SEDE_ITEMS,
  despacho: DESPACHO_ITEMS,
  administracion: ADMIN_ITEMS,
}

export type LegacyTool = {
  /** Route segment of the page that still lives in the (anteriores) group. */
  slug: string
  /** Key under `boletin.legacy`. */
  labelKey: string
  /** The slice that ships its replacement and deletes this row. */
  replacedIn: string
  adminOnly?: boolean
}

/** «Herramientas anteriores»: what Despacho still needs from the old pages, for rank >= 1. */
export const LEGACY_TOOLS: readonly LegacyTool[] = [
  { slug: "mapa", labelKey: "mapa", replacedIn: "SL7" },
  { slug: "parcelas", labelKey: "parcelas", replacedIn: "SL7" },
  { slug: "zonas", labelKey: "zonas", replacedIn: "SL7" },
  { slug: "historial", labelKey: "historial", replacedIn: "SL7" },
  { slug: "patrullas", labelKey: "patrullas", replacedIn: "SL8" },
  { slug: "censo", labelKey: "censo", replacedIn: "SL8" },
  { slug: "oficiales", labelKey: "oficiales", replacedIn: "SL8" },
  { slug: "tesoreria", labelKey: "tesoreria", replacedIn: "SL9" },
  { slug: "auditoria", labelKey: "auditoria", replacedIn: "SL9" },
  { slug: "admin/jugadores", labelKey: "adminJugadores", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/megafonia", labelKey: "adminMegafonia", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/traslado", labelKey: "adminTraslado", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/notificaciones", labelKey: "adminNotificaciones", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/senalizacion", labelKey: "adminSenalizacion", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/skins", labelKey: "adminSkins", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/apps", labelKey: "adminApps", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/rendimiento", labelKey: "adminRendimiento", replacedIn: "SL10", adminOnly: true },
  { slug: "admin/actividad", labelKey: "adminActividad", replacedIn: "SL10", adminOnly: true },
]

export const hrefOf = (slug: string): string => (slug ? `${GOBIERNO_ROOT}/${slug}` : GOBIERNO_ROOT)

/** The route segment after /smartrotom/gobierno, without slashes at the ends. */
export function slugOf(pathname: string | null): string {
  if (!pathname || !pathname.startsWith(GOBIERNO_ROOT)) return ""
  return pathname.slice(GOBIERNO_ROOT.length).replace(/^\/+|\/+$/g, "")
}

export function areaOf(pathname: string | null): Area {
  const slug = slugOf(pathname)
  if (slug === "despacho" || slug.startsWith("despacho/")) return "despacho"
  if (slug === "admin" || slug.startsWith("admin/")) return "administracion"
  return "sede"
}

/** Whether `item` is the page the pathname is on (the Portada only matches itself). */
export function isCurrent(item: Pick<BoletinNavItem, "slug">, pathname: string | null): boolean {
  const slug = slugOf(pathname)
  if (item.slug === "") return slug === ""
  return slug === item.slug || slug.startsWith(`${item.slug}/`)
}

/** Where the area switch lands: the area's first screen. */
export function areaHref(area: Area): string {
  const first = ITEMS_BY_AREA[area][0]
  return first ? hrefOf(first.slug) : GOBIERNO_ROOT
}
