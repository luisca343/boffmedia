import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { isToolNew, listTools } from "@boffmedia/tool-kit"
import { messages as hytale } from "@boffmedia/tools-hytale/catalog"
import { messages as mhwilds } from "@boffmedia/tools-mhwilds/catalog"
import { messages as minecraft } from "@boffmedia/tools-minecraft/catalog"
import { messages as pokemon } from "@boffmedia/tools-pokemon/catalog"
import { messages as mewgenics } from "@boffmedia/tools-mewgenics/catalog"
import { messages as misc } from "@boffmedia/tools-misc/catalog"
import { messages as battlesim } from "@boffmedia/tools-battlesim/catalog"
import { LINK_ONLY_TOOL_KEYS, getGameEntry, getLandingItems, isToolEntryVisible, type ToolEntry } from "../index"
import { NOT_ON_WEB, WEB_CAPABILITIES, WEB_MANIFESTS, isWebSupported } from "../../tool-catalog"
import { HUB_SLUGS, buildHubGames } from "@/components/boffmedia/ui/tools/tools-data"
import { filterTools, matchTool, normalizeSearch } from "@/components/boffmedia/ui/tools/tool-search"

const SLUGS = ["pokemon", "mhwilds", "otros", "minecraft", "hytale"]
const entries: ToolEntry[] = SLUGS.flatMap((s) => getGameEntry(s)!.categories.flatMap((c) => c.tools))
const ADMIN = { roles: ["BOFF_ADMIN"] }

describe("web catalogue = kit manifests", () => {
  it("registers the same tool packages the desktop does", () => {
    const desktop = readFileSync(path.resolve(__dirname, "../../../../../desktop/src/register-tools.ts"), "utf8")
    const packages = [...desktop.matchAll(/@boffmedia\/(tools-[a-z]+)\/tools/g)].map((m) => m[1]).sort()
    const web = readFileSync(path.resolve(__dirname, "../../tool-catalog.ts"), "utf8")
    const webPackages = [...web.matchAll(/@boffmedia\/(tools-[a-z]+)\/tools/g)].map((m) => m[1]).sort()
    expect(webPackages).toEqual(packages)
  })

  it("every manifest has a web card or is listed in NOT_ON_WEB with a reason", () => {
    const routed = new Set(entries.map((e) => e.toolId))
    for (const manifest of WEB_MANIFESTS) {
      if (routed.has(manifest.id as never)) continue
      expect(NOT_ON_WEB[manifest.id], `${manifest.id} has no web entry and no NOT_ON_WEB reason`).toBeTruthy()
    }
    for (const id of Object.keys(NOT_ON_WEB)) {
      expect(routed.has(id as never), `${id} is in NOT_ON_WEB but has a web entry`).toBe(false)
    }
  })

  it("every web card resolves to a manifest, apart from link-only entries", () => {
    const ids = new Set(WEB_MANIFESTS.map((m) => m.id))
    for (const slug of SLUGS) {
      for (const item of getLandingItems(slug, ADMIN)) {
        if (item.toolId === undefined) {
          expect(LINK_ONLY_TOOL_KEYS, `${slug}/${item.key} has a card but no toolId`).toContain(item.key)
        } else {
          expect(ids.has(item.toolId), `${slug}/${item.key} -> ${item.toolId}`).toBe(true)
        }
      }
    }
  })

  it("web entries take label and roles from the manifest", () => {
    for (const manifest of WEB_MANIFESTS) {
      const entry = entries.find((e) => e.toolId === manifest.id && e.nameKey === manifest.titleKey)
      if (!entry) continue
      // Listing roles (manifest listRoles) are folded in on top of requiredRoles.
      for (const role of manifest.requiredRoles ?? []) expect(entry.requiredRoles).toContain(role)
    }
    const keys = entries.find((e) => e.key === "keys")!
    expect(keys.requiredRoles).toEqual(["BOFF_ADMIN"])
  })

  it("manifest message keys resolve in both locales", () => {
    const catalogs = [hytale, mhwilds, minecraft, pokemon, mewgenics, misc, battlesim]
    const lookup = (locale: "es" | "en", key: string) => {
      for (const catalog of catalogs) {
        let node: unknown = (catalog as Record<string, unknown>)[locale]
        for (const part of key.split(".")) node = (node as Record<string, unknown> | undefined)?.[part]
        if (typeof node === "string") return node
      }
      return undefined
    }
    for (const manifest of WEB_MANIFESTS) {
      for (const locale of ["es", "en"] as const) {
        for (const key of [manifest.titleKey, manifest.descriptionKey]) {
          expect(lookup(locale, key), `${manifest.id} ${locale} ${key}`).toBeTruthy()
        }
      }
    }
  })

  it("a tool needing a capability the web lacks is not listed", () => {
    const manifest = WEB_MANIFESTS.find((m) => m.id === "misc.biblioteca")!
    expect(isWebSupported(manifest)).toBe(true)
    expect(isWebSupported({ ...manifest, requiredCapabilities: ["api"] })).toBe(true)
    const original = WEB_CAPABILITIES.api
    WEB_CAPABILITIES.api = false
    try {
      expect(isToolEntryVisible(entries.find((e) => e.toolId === "misc.myrient")!, {})).toBe(false)
    } finally {
      WEB_CAPABILITIES.api = original
    }
  })

  it("only recently added tools are new", () => {
    expect(isToolNew({ addedAt: "2026-11-26" }, new Date("2026-12-04"))).toBe(true)
    expect(isToolNew({ addedAt: "2026-11-26" }, new Date("2027-03-01"))).toBe(false)
    expect(isToolNew({}, new Date("2026-12-04"))).toBe(false)
    expect(listTools().every((m) => !("popularity" in m))).toBe(true)
  })
})

describe("hub content", () => {
  const t = (key: string) => key
  it("orders domains Pokemon, MH Wilds, Minecraft, Hytale, Otros", () => {
    expect([...HUB_SLUGS]).toEqual(["pokemon", "mhwilds", "minecraft", "hytale", "otros"])
  })

  it("never lists two cards on one URL", () => {
    for (const game of buildHubGames(t, ADMIN)) {
      const hrefs = game.tools.map((x) => x.href)
      expect(new Set(hrefs).size, `${game.slug}: ${hrefs.join(", ")}`).toBe(hrefs.length)
    }
  })

  it("lists the three previously missing misc tools", () => {
    const otros = buildHubGames(t, ADMIN).find((g) => g.slug === "otros")!
    const hrefs = otros.tools.map((x) => x.href)
    for (const href of ["/otros/biblioteca", "/otros/myrient", "/otros/mewgenics/builder"]) expect(hrefs).toContain(href)
  })

  it("hides the admin-only Steam keys from non-admins", () => {
    const otros = buildHubGames(t, { roles: [] }).find((g) => g.slug === "otros")!
    expect(otros.tools.some((x) => x.href === "/otros/keys")).toBe(false)
  })

  it("lists the ROM library and downloader to admins only (web listing, not route access)", () => {
    for (const view of [{ roles: [] }, {}]) {
      const hrefs = buildHubGames(t, view).find((g) => g.slug === "otros")!.tools.map((x) => x.href)
      expect(hrefs).not.toContain("/otros/biblioteca")
      expect(hrefs).not.toContain("/otros/myrient")
      expect(hrefs).toContain("/otros/mewgenics/builder")
    }
  })
})

describe("search", () => {
  // Real manifest titles/descriptions, es locale, so the matcher sees real text.
  const lookup = (key: string) => {
    for (const catalog of [hytale, mhwilds, minecraft, pokemon, mewgenics, misc, battlesim]) {
      let node: unknown = (catalog as Record<string, unknown>).es
      for (const part of key.split(".")) node = (node as Record<string, unknown> | undefined)?.[part]
      if (typeof node === "string") return node
    }
    return key
  }
  const games = buildHubGames(lookup, ADMIN)
  const all = games.flatMap((g) => g.tools)
  const hits = (q: string) => filterTools(all, q).map((x) => x.href)

  it("normalises accents and case", () => {
    expect(normalizeSearch("  Daño Pokémon ")).toBe("dano pokemon")
  })

  it('"minecraft" returns all three Minecraft tools', () => {
    const found = hits("minecraft").filter((h) => h.startsWith("/minecraft"))
    expect(found.sort()).toEqual(["/minecraft/schematic-compat", "/minecraft/schematic-viewer", "/minecraft/seeds"])
  })

  it('"seeds" returns the Minecraft seed finder and the Hytale seed viewer', () => {
    const found = hits("seeds")
    expect(found).toContain("/minecraft/seeds")
    expect(found).toContain("/hytale/seeds")
  })

  it.each(["daño", "dano", "damage", "DAÑO"])('"%s" returns the damage calculator', (q) => {
    expect(hits(q)).toContain("/pokemon/vgc/damage-calculator")
  })

  it.each([
    ["schematic", "/minecraft/schematic-compat"],
    ["esquema", "/minecraft/schematic-viewer"],
    ["teambuilder", "/pokemon/teambuilder"],
    ["tier", "/pokemon/vgc/speed"],
    ["bestiary", "/mhwilds/monsters"],
    ["semillas", "/hytale/seeds"],
  ])('"%s" finds %s', (q, href) => {
    expect(hits(q)).toContain(href)
  })

  it("empty queries match nothing", () => {
    expect(matchTool({ search: "x" }, "  ")).toBe(false)
  })
})
