/** The five sections of «Red viaria». `?tab=` accepts only these names and the older ones below. */
export const VIARIA_TABS = ["plano", "vias", "senales", "conservacion", "historial"] as const
export type ViariaTab = (typeof VIARIA_TABS)[number]

/** Where each of the former nine sections lives now, so a saved link still opens the right place. */
const FORMER: Record<string, ViariaTab> = {
  red: "plano",
  rotondas: "plano",
  gps: "plano",
  carreteras: "vias",
  inventario: "senales",
  carteles: "senales",
  incidencias: "conservacion",
  obras: "conservacion",
}

/** The section a link asks for, or null when it names none. */
export function parseViariaTab(raw: string | null | undefined): ViariaTab | null {
  if (!raw) return null
  return (VIARIA_TABS as readonly string[]).includes(raw) ? (raw as ViariaTab) : Object.hasOwn(FORMER, raw) ? FORMER[raw] : null
}

/** The section to show. A link with only `?id=` is a shared sign and opens Señales, as it always did. */
export function viariaTabOf(raw: string | null | undefined, signId?: string | null): ViariaTab {
  return parseViariaTab(raw) ?? (signId ? "senales" : "plano")
}
