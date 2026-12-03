import { describe, expect, it } from "vitest"
import { TOOL_ACCESS_CATALOG, childrenOf, isKnownToolId, type ToolAccessMap } from "@boffmedia/tool-access"
import {
  LINK_ONLY_TOOL_KEYS,
  findToolEntryById,
  getGameEntry,
  getLandingItems,
  isToolEntryVisible,
  toolsVisibleTo,
  type ToolEntry,
} from "../index"
import { tv3ToolCount, tv3ToolsFor } from "@/components/boffmedia/ui/landing/landing-data"

const SLUGS = ["pokemon", "mhwilds", "otros", "minecraft", "hytale"]
const games = SLUGS.map((slug) => getGameEntry(slug)!)
const allTools: ToolEntry[] = games.flatMap((g) => g.categories.flatMap((c) => c.tools))

const ADMIN = { roles: ["BOFF_ADMIN"] }
const USER = { roles: [] as string[] }

describe("registry consistency", () => {
  it("every registry game exists", () => {
    expect(games.every(Boolean)).toBe(true)
  })

  it("every tool has a known toolId unless it is link-only", () => {
    for (const tool of allTools) {
      if (LINK_ONLY_TOOL_KEYS.includes(tool.key)) {
        expect(tool.toolId, tool.key).toBeUndefined()
      } else {
        expect(tool.toolId, tool.key).toBeDefined()
        expect(isKnownToolId(tool.toolId!), `${tool.key} -> ${tool.toolId}`).toBe(true)
      }
    }
  })

  it("every category toolId is a known id", () => {
    for (const category of games.flatMap((g) => g.categories)) {
      if (category.toolId) expect(isKnownToolId(category.toolId), category.key).toBe(true)
    }
  })

  it("every tcgpocket child is reachable from the registry", () => {
    for (const child of childrenOf("pokemon.tcgpocket")) {
      expect(findToolEntryById(child), child).toBeDefined()
    }
  })

  it("every catalog id with a web route is in the registry, except the unregistered routes", () => {
    const unregistered = ["misc.biblioteca", "misc.myrient", "misc.mewgenics-builder"]
    for (const { id } of TOOL_ACCESS_CATALOG) {
      if (unregistered.includes(id)) continue
      expect(findToolEntryById(id), id).toBeDefined()
    }
  })
})

describe("visibility", () => {
  const find = (id: string) => findToolEntryById(id)!

  it("shows an enabled tool and hides a disabled one", () => {
    const entry = find("pokemon.vgc-calc")
    expect(isToolEntryVisible(entry, USER)).toBe(true)
    expect(isToolEntryVisible(entry, { ...USER, access: { "pokemon.vgc-calc": "disabled" } })).toBe(false)
  })

  it("hides a staff tool from undefined and non-admin roles, shows it to BOFF_ADMIN", () => {
    const access: ToolAccessMap = { "pokemon.vgc-calc": "staff" }
    const entry = find("pokemon.vgc-calc")
    expect(isToolEntryVisible(entry, { access })).toBe(false)
    expect(isToolEntryVisible(entry, { access, roles: [] })).toBe(false)
    expect(isToolEntryVisible(entry, { access, ...ADMIN })).toBe(true)
  })

  it("hides a child under a disabled parent", () => {
    const access: ToolAccessMap = { "pokemon.tcgpocket": "disabled" }
    expect(isToolEntryVisible(find("pokemon.tcgpocket.cards"), { access, ...ADMIN })).toBe(false)
  })

  it("keeps link-only entries visible whatever the access map says", () => {
    const pokedex = allTools.find((t) => LINK_ONLY_TOOL_KEYS.includes(t.key))
    if (pokedex) expect(isToolEntryVisible(pokedex, { access: {} })).toBe(true)
  })

  it("toolsVisibleTo filters through the same predicate", () => {
    const access: ToolAccessMap = { "mhwilds.tree": "disabled" }
    const mh = games.find((g) => g.slug === "mhwilds")!.categories.flatMap((c) => c.tools)
    const visible = toolsVisibleTo(mh, { access })
    expect(visible.some((t) => t.toolId === "mhwilds.tree")).toBe(false)
    expect(visible.length).toBe(mh.length - 1)
  })
})

describe("landing", () => {
  it("drops the tcgpocket category card when the tool is disabled", () => {
    const keys = (access?: ToolAccessMap) => getLandingItems("pokemon", { access, ...ADMIN }).map((i) => i.href)
    expect(keys()).toContain("/pokemon/tcgpocket")
    expect(keys({ "pokemon.tcgpocket": "disabled" })).not.toContain("/pokemon/tcgpocket")
  })

  it("tv3ToolCount and tv3ToolsFor exclude Steam keys for non-admins", () => {
    expect(tv3ToolsFor(USER).some((t) => t.toolId === "misc.keys")).toBe(false)
    expect(tv3ToolsFor(ADMIN).some((t) => t.toolId === "misc.keys")).toBe(true)
    expect(tv3ToolCount(USER)).toBeLessThanOrEqual(tv3ToolCount(ADMIN))
  })
})
