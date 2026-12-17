/** Tabs of «Red viaria», in the prototype's order. The `?tab=` parameter accepts only these names. */
export const VIARIA_TABS = ["red", "carreteras", "inventario", "carteles", "rotondas", "incidencias", "obras", "gps", "historial"] as const
export type ViariaTab = (typeof VIARIA_TABS)[number]

/** Every tab reads live data now: the Roads network, the signs, or the Gobierno API for the registers. */
export const LIVE_TABS: readonly ViariaTab[] = VIARIA_TABS

/** The historical landing: a link without `tab` (for example `?id=…`) opens Carteles, as it always did. */
export const DEFAULT_VIARIA_TAB: ViariaTab = "carteles"

/** The allowed tab for a raw parameter, or null when the parameter is absent or not on the list. */
export function parseViariaTab(raw: string | null | undefined): ViariaTab | null {
  return (VIARIA_TABS as readonly string[]).includes(raw ?? "") ? (raw as ViariaTab) : null
}

/** The tab to show: the allowed parameter, else the historical landing. Never a foreign value. */
export function viariaTabOf(raw: string | null | undefined): ViariaTab {
  return parseViariaTab(raw) ?? DEFAULT_VIARIA_TAB
}
