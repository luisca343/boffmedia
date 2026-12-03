import type { ToolAccessState } from "./states"

/** Role a viewer needs to use a tool whose effective state is `staff`. */
export const STAFF_ROLE = "BOFF_ADMIN"

export interface ToolCatalogEntry {
  readonly id: string
  readonly parent?: string
  readonly defaultAccess: ToolAccessState
}

/**
 * Every gateable tool. Top-level ids mirror the tool-kit manifests (a package
 * test reads packages/tools/*\/src/tools.ts and fails on drift). Children model
 * sub-views that are gated independently under a parent.
 */
export const TOOL_ACCESS_CATALOG = [
  { id: "pokemon.pmdsky", defaultAccess: "enabled" },
  { id: "pokemon.tcgpocket", defaultAccess: "enabled" },
  { id: "pokemon.tcgpocket.cards", parent: "pokemon.tcgpocket", defaultAccess: "enabled" },
  { id: "pokemon.tcgpocket.collection", parent: "pokemon.tcgpocket", defaultAccess: "enabled" },
  { id: "pokemon.tcgpocket.packs", parent: "pokemon.tcgpocket", defaultAccess: "enabled" },
  { id: "pokemon.tcgpocket.battles", parent: "pokemon.tcgpocket", defaultAccess: "enabled" },
  { id: "pokemon.vgc-calc", defaultAccess: "enabled" },
  { id: "pokemon.vgc-speed", defaultAccess: "enabled" },
  { id: "pokemon.vgc-meta", defaultAccess: "enabled" },
  { id: "pokemon.vgc-tracker", defaultAccess: "enabled" },
  { id: "pokemon.battlesim", defaultAccess: "enabled" },
  { id: "pokemon.teambuilder", defaultAccess: "enabled" },
  { id: "mhwilds.planner", defaultAccess: "enabled" },
  { id: "mhwilds.tree", defaultAccess: "enabled" },
  { id: "mhwilds.bestiary", defaultAccess: "enabled" },
  { id: "mhwilds.armor", defaultAccess: "enabled" },
  { id: "mhwilds.wishlist", defaultAccess: "enabled" },
  { id: "minecraft.schematic-compat", defaultAccess: "enabled" },
  { id: "minecraft.schematic-viewer", defaultAccess: "enabled" },
  { id: "minecraft.seeds", defaultAccess: "enabled" },
  { id: "misc.sorteos", defaultAccess: "enabled" },
  { id: "misc.keys", defaultAccess: "enabled" },
  { id: "misc.steamfree", defaultAccess: "enabled" },
  { id: "misc.biblioteca", defaultAccess: "enabled" },
  { id: "misc.myrient", defaultAccess: "enabled" },
  { id: "misc.mewgenics-codex", defaultAccess: "enabled" },
  { id: "misc.mewgenics-builder", defaultAccess: "enabled" },
  { id: "hytale.seeds", defaultAccess: "enabled" },
] as const satisfies readonly ToolCatalogEntry[]

export type ToolId = (typeof TOOL_ACCESS_CATALOG)[number]["id"]

export const TOOL_IDS: readonly ToolId[] = TOOL_ACCESS_CATALOG.map((e) => e.id)

const BY_ID: ReadonlyMap<string, ToolCatalogEntry> = new Map(
  TOOL_ACCESS_CATALOG.map((e) => [e.id, e as ToolCatalogEntry]),
)

export function isKnownToolId(id: string): id is ToolId {
  return BY_ID.has(id)
}

export function getCatalogEntry(id: string): ToolCatalogEntry | undefined {
  return BY_ID.get(id)
}

export function childrenOf(id: string): ToolId[] {
  return TOOL_ACCESS_CATALOG.filter((e) => "parent" in e && e.parent === id).map((e) => e.id)
}
