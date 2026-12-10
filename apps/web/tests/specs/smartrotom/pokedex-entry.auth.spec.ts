import { test, expect } from "../../fixtures"

// Unown (28 forms) is the tray's hard case: two rows of thumbnails and a «Ver las 28» cell.
const UNOWN = 201

test.describe("Pokédex entry page", () => {
  test.beforeEach(async ({ pokedexEntryPage }) => {
    await pokedexEntryPage.goto(UNOWN)
  })

  test("the showcase names the Pokémon and offers Seguir", { tag: "@smoke" }, async ({ pokedexEntryPage }) => {
    await expect(pokedexEntryPage.showcase.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(pokedexEntryPage.showcase.getByRole("button", { name: /^(Seguir|Siguiendo)$/ })).toBeVisible()
  })

  test("the sections come in the design order", async ({ pokedexEntryPage, page }) => {
    const ids = await page.$$eval("section[id]", (sections) => sections.map((s) => s.id))
    expect(ids.filter((id) => ["info", "spawns", "evo", "stats", "effect", "moves", "variants"].includes(id))).toEqual([
      "info",
      "spawns",
      "evo",
      "stats",
      "effect",
      "moves",
      "variants",
    ])
    await expect(pokedexEntryPage.sectionNav).toBeVisible()
  })

  test("Ver las 28 opens the dialog, Esc closes it and focus returns to the tray", async ({ pokedexEntryPage, page }) => {
    await expect(pokedexEntryPage.seeAllForms).toBeVisible()
    await pokedexEntryPage.seeAllForms.click()
    await expect(pokedexEntryPage.variantsDialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(pokedexEntryPage.variantsDialog).toBeHidden()
    await expect(pokedexEntryPage.seeAllForms).toBeFocused()
  })
})
