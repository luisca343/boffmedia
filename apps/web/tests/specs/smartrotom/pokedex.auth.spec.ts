import { test, expect } from "../../fixtures"
import { mockGet, apiOk } from "../../helpers/api"

const POKEMON_URL = "https://api.ficuslab.es/smartrotom/pokemon"
const DEX_URL = "**/pokemon/dex/detailed/**"

const mockPokemon = {
  dex: 25,
  name: "Pikachu",
  spriteUrl: "/img/pokemon/25.png",
  forms: [],
}

// The player's own Pokédex data: Inicio waits for it before it honours a player filter such as Siguiendo.
const mockDex = {
  seenPokemon: [],
  caughtPokemon: ["25:base"],
  shinyPokemon: [],
  totalPokemon: 1067,
  seenCount: 1,
  caughtCount: 1,
  shinyCount: 0,
  missingSeenPokemon: 0,
  missingCaughtPokemon: 0,
  missingSeenForms: 0,
  missingCaughtForms: 0,
}

// The assertions read the Spanish copy; the browser would otherwise ask for English.
test.use({ locale: "es-ES" })

test.describe("Pokédex Inicio", () => {
  test.beforeEach(async ({ pokedexPage, page }) => {
    await mockGet(page, POKEMON_URL, apiOk([mockPokemon]))
    await mockGet(page, DEX_URL, apiOk(mockDex))
    await pokedexPage.goto()
  })

  test("Cerca de ti and the band are visible", { tag: "@smoke" }, async ({ pokedexPage }) => {
    await expect(pokedexPage.heading).toBeVisible()
    await expect(pokedexPage.bandNav).toBeVisible()
    await expect(pokedexPage.key("Inicio")).toHaveAttribute("aria-current", "page")
  })

  test("key 4 opens Consulta", async ({ pokedexPage, page }) => {
    await expect(pokedexPage.heading).toBeVisible()
    await page.keyboard.press("4")
    await expect(page).toHaveURL(/\/smartrotom\/pokedex\/(tipos|movimientos|habilidades)/)
  })

  test("Consulta remembers Habilidades after a reload", async ({ pokedexPage, page }) => {
    await page.goto("/smartrotom/pokedex/habilidades")
    await expect(page.getByRole("navigation", { name: "Consulta" }).getByRole("link", { name: /^Habilidades/ })).toHaveAttribute("aria-current", "page")
    await page.reload()
    await pokedexPage.goto()
    await pokedexPage.key("Consulta").click()
    await expect(page).toHaveURL(/\/smartrotom\/pokedex\/habilidades/)
  })

  test("/spawns?fav=1 lands on Inicio with Siguiendo pressed", async ({ pokedexPage, page }) => {
    await page.goto("/smartrotom/pokedex/spawns?fav=1")
    await expect(page).toHaveURL(/\/smartrotom\/pokedex\?fav=1/)
    await expect(pokedexPage.heading).toBeVisible()
    await expect(pokedexPage.followingFilter).toHaveAttribute("aria-pressed", "true")
  })

  test("search finds Pikachu by name and by number", async ({ pokedexPage }) => {
    await expect(pokedexPage.heading).toBeVisible()
    await pokedexPage.search("pika")
    await expect(pokedexPage.result(/Pikachu/)).toBeVisible()
    await pokedexPage.searchBox.fill("25")
    await expect(pokedexPage.result(/Pikachu/)).toBeVisible()
  })
})
