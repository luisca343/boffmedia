import { describe, expect, it } from "vitest"
import { loadMessages } from "./catalog"
import { mergeMessages } from "./merge-messages"
import { scopeForPathname } from "./scopes"

describe("route message catalogs", () => {
  it("matches exact path segments and their children", () => {
    expect(scopeForPathname("/smartrotom/pokedex/entrada/25")).toBe("/smartrotom/pokedex")
    expect(scopeForPathname("/smartrotom/arcade/squirdle")).toBe("/smartrotom/arcade")
    expect(scopeForPathname("/smartrotom/pokedex-old")).toBeUndefined()
    expect(scopeForPathname("/application")).toBeUndefined()
  })

  it.each(["es", "en"])("ships the core and loads the correct additions during navigation in %s", async (locale) => {
    const [core, full, pokedex, arcade, rooker] = await Promise.all([
      loadMessages(locale, "core"),
      loadMessages(locale, "all"),
      loadMessages(locale, "/smartrotom/pokedex"),
      loadMessages(locale, "/smartrotom/arcade"),
      loadMessages(locale, "/smartrotom/rooker"),
    ])
    expect(core).toHaveProperty("pokedex.category_physical")
    expect(core).not.toHaveProperty("pokedex.form_teras")
    expect(core).not.toHaveProperty("pokedex.attack_absorb")
    expect(core).not.toHaveProperty("rooker")

    const onPokedex = mergeMessages(core, pokedex)
    expect(onPokedex.pokedex).toEqual(full.pokedex)
    expect(onPokedex.nav).toBe(core.nav)
    expect(onPokedex).not.toHaveProperty("rooker")

    const onArcade = mergeMessages(core, arcade)
    expect(onArcade).toHaveProperty("pokedex.form_teras")
    expect(onArcade).not.toHaveProperty("pokedex.attack_absorb")

    const onRooker = mergeMessages(core, rooker)
    expect(onRooker.rooker).toEqual(full.rooker)
    expect(onRooker.pokedex).toBe(core.pokedex)
    expect(Buffer.byteLength(JSON.stringify(full)) - Buffer.byteLength(JSON.stringify(core))).toBeGreaterThan(400_000)
  })
})
