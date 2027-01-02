import type { IconName } from "../_components/boletin/Icon"

// The three area item lists of the Boletín shell. An item exists only when its screen does (no dead links).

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
  { id: "empleo", slug: "empleo", labelKey: "empleo", icon: "empleo" },
  { id: "tablon", slug: "tablon", labelKey: "tablon", icon: "tablon" },
  { id: "sebusca", slug: "se-busca", labelKey: "sebusca", icon: "sebusca" },
  { id: "subastas", slug: "subastas", labelKey: "subastas", icon: "subastas" },
  { id: "eventos", slug: "eventos", labelKey: "eventos", icon: "eventos" },
  { id: "consultas", slug: "consultas", labelKey: "consultas", icon: "consultas" },
  { id: "normativa", slug: "normativa", labelKey: "normativa", icon: "normativa" },
  { id: "registro", slug: "registro", labelKey: "registro", icon: "registro" },
  { id: "mapa", slug: "mapa", labelKey: "mapa", icon: "mapa" },
]

export const DESPACHO_ITEMS: readonly BoletinNavItem[] = [
  { id: "bandeja", slug: "despacho/bandeja", labelKey: "bandeja", icon: "bandeja", badge: "bandeja" },
  { id: "casos", slug: "despacho/casos", labelKey: "casos", icon: "casos" },
  { id: "servicio", slug: "despacho/servicio", labelKey: "servicio", icon: "servicio" },
  { id: "catastro", slug: "despacho/catastro", labelKey: "catastro", icon: "catastro" },
  { id: "hacienda", slug: "despacho/hacienda", labelKey: "hacienda", icon: "hacienda" },
  { id: "poblacion", slug: "despacho/poblacion", labelKey: "poblacion", icon: "poblacion" },
  { id: "publicar", slug: "despacho/publicar", labelKey: "publicar", icon: "publicar" },
  { id: "auditoria", slug: "despacho/auditoria", labelKey: "auditoria", icon: "auditoria" },
]

export const ADMIN_ITEMS: readonly BoletinNavItem[] = [
  { id: "jugadores", slug: "admin/jugadores", labelKey: "jugadores", icon: "jugadores" },
  { id: "megafonia", slug: "admin/megafonia", labelKey: "megafonia", icon: "megafonia" },
  { id: "senalizacion", slug: "admin/senalizacion", labelKey: "senal", icon: "senal" },
  { id: "skins", slug: "admin/skins", labelKey: "skins", icon: "skins" },
  { id: "rendimiento", slug: "admin/rendimiento", labelKey: "rendimiento", icon: "rendimiento" },
]

export const ITEMS_BY_AREA: Record<Area, readonly BoletinNavItem[]> = {
  sede: SEDE_ITEMS,
  despacho: DESPACHO_ITEMS,
  administracion: ADMIN_ITEMS,
}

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
