import { expect, test } from "@playwright/test"
import { apiOk, mockGet } from "../../helpers/api"

const uuid = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"
const token = "passport-test-token"

test.use({ locale: "es-ES", viewport: { width: 1440, height: 810 } })

test("recovers the passport after a stale session, opens the book and reads the identity and the card", async ({ page }) => {
  await mockGet(page, "**/smartrotom/pokemon/sprites/manifest", apiOk({ sprites: {} }))
  await mockGet(page, "**/api/auth/csrf", { csrfToken: "test-csrf" })
  let refreshed = false
  await page.route("**/api/auth/session*", (route) => {
    if (route.request().method() === "POST") refreshed = true
    return route.fulfill({
      json: {
        user: {
          id: 1, name: "Trainer", roles: [], smartRotomUser: { uuid, username: "Trainer" },
          accessToken: refreshed ? token : "stale-token",
        },
        expires: "2099-01-01T00:00:00Z",
      },
    })
  })
  await page.route(`**/smartrotom/pasaporte/profile/${uuid}`, async (route) => {
    const authenticated = route.request().headers().authorization === `Bearer ${token}`
    await route.fulfill({
      status: authenticated ? 200 : 404,
      json: authenticated ? apiOk({
        uuid, username: "Trainer", trainerId: "TR-12345", region: "Teras",
        memberSince: "2026-01-01T00:00:00Z", rank: 0, title: "Trainer", completionPct: 0,
      }) : { message: "Passport has not been issued" },
    })
  })
  await page.route("**/smartrotom/player/stats", (route) => route.fulfill({ status: 503 }))
  await page.route(`https://mc-heads.net/body/${uuid}/*`, (route) => route.abort())
  await page.route(`https://mc-heads.net/avatar/${uuid}/*`, (route) => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16"/></svg>',
  }))

  await page.goto("/smartrotom/pasaporte")

  // The closed cover shows the holder's name once the stale session has been refreshed.
  const book = page.getByRole("region", { name: "Pasaporte de Trainer" })
  await expect(book).toBeVisible()
  await expect(book.getByText("Trainer", { exact: true }).filter({ visible: true }).first()).toBeVisible()
  expect(refreshed).toBe(true)

  // Right arrow opens the book on the Índice; key 2 jumps to Identidad.
  const bar = book.getByRole("list", { name: "Capítulos" })
  await page.keyboard.press("ArrowRight")
  await expect(bar.getByRole("button", { name: "Índice" })).toHaveAttribute("aria-current", "true")
  await page.keyboard.press("2")
  await expect(bar.getByRole("button", { name: "Identidad" })).toHaveAttribute("aria-current", "true")

  // The portrait loads; the statistics failed (503), so the chapter says so and offers a retry.
  const portrait = page.getByAltText("Fotografía del titular").filter({ visible: true }).first()
  await expect(portrait).toHaveJSProperty("naturalWidth", 16)
  await expect(page.getByRole("alert").filter({ hasText: "No se ha podido leer este capítulo" })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole("button", { name: "Volver a intentar" })).toBeVisible()

  // The card is the right leaf of Identidad on a spread, and the next sheet on a narrower layout.
  const trainerId = page.getByText("TR-12345", { exact: true }).filter({ visible: true })
  if ((await trainerId.count()) === 0) await page.keyboard.press("ArrowRight")
  await expect(trainerId).toBeVisible()
})

test("Temporada lists the season battles and highlights the trainer in the ranking", async ({ page }) => {
  await mockGet(page, "**/smartrotom/pokemon/sprites/manifest", apiOk({ sprites: {} }))
  await mockGet(page, "**/api/auth/csrf", { csrfToken: "test-csrf" })
  await page.route("**/api/auth/session*", (route) =>
    route.fulfill({
      json: {
        user: { id: 1, name: "Trainer", roles: [], smartRotomUser: { uuid, username: "Trainer" }, accessToken: token },
        expires: "2099-01-01T00:00:00Z",
      },
    }),
  )
  await page.route(`**/smartrotom/pasaporte/profile/${uuid}`, (route) =>
    route.fulfill({
      json: apiOk({
        uuid, username: "Trainer", trainerId: "TR-12345", region: "Teras",
        memberSince: "2026-01-01T00:00:00Z", rank: 0, title: "Trainer", titleKey: "novato",
        classLadder: [{ key: "novato", min: 0 }], completionPct: 0,
      }),
    }),
  )
  await page.route("**/smartrotom/player/stats", (route) => route.fulfill({ status: 503 }))

  // 30 battles, newest first, alternating results; lpAfter is only decoration here.
  const battles = Array.from({ length: 30 }, (_, i) => ({
    replayId: 900 - i,
    win: i % 2 === 0,
    opponent: `Rival${i + 1}`,
    createdAt: new Date(Date.UTC(2026, 11, 12, 12, 0) - i * 3_600_000).toISOString(),
    delta: i % 2 === 0 ? 20 : -12,
    lpAfter: 400 - i * 4,
  }))
  const ranking = [
    ...Array.from({ length: 8 }, (_, i) => ({
      position: i + 1, username: `Top${i + 1}`, tierKey: "oro", tier: "Oro", lp: 900 - i * 20, wins: 40 - i, losses: i, isTrainer: false,
    })),
    { position: 11, username: "Pinar", tierKey: "plata", tier: "Plata", lp: 420, wins: 20, losses: 5, isTrainer: false },
    { position: 12, username: "Trainer", tierKey: "plata", tier: "Plata", lp: 400, wins: 18, losses: 6, isTrainer: true },
    { position: 13, username: "Nilo", tierKey: "plata", tier: "Plata", lp: 380, wins: 17, losses: 6, isTrainer: false },
  ]
  await page.route(`**/smartrotom/pasaporte/season/${uuid}`, (route) =>
    route.fulfill({
      json: apiOk({
        season: { id: 1, number: 7, name: "Ciclo de Otoño", startsAt: "2026-10-01T00:00:00Z", endsAt: "2027-01-18T00:00:00Z" },
        standing: {
          battles: 30, wins: 15, losses: 15, streak: 1, lp: 400, peakLp: 440, tierKey: "plata", tier: "Plata",
          division: "II", nextAt: 500, regionRank: 12,
        },
        ladder: [
          { key: "bronce", name: "Bronce", minLp: 0 },
          { key: "plata", name: "Plata", minLp: 300 },
          { key: "oro", name: "Oro", minLp: 500 },
        ],
        battles,
        ranking,
      }),
    }),
  )

  await page.goto("/smartrotom/pasaporte")
  const book = page.getByRole("region", { name: "Pasaporte de Trainer" })
  await expect(book).toBeVisible()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("6")
  const bar = book.getByRole("list", { name: "Capítulos" })
  await expect(bar.getByRole("button", { name: "Temporada" })).toHaveAttribute("aria-current", "true")

  // Seal and figures first, then the battles facing the ranking.
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("button", { name: "Ver la repetición contra Rival1" }).filter({ visible: true })).toBeVisible()
  await expect(page.getByText("vs. Rival1", { exact: true }).filter({ visible: true })).toBeVisible()
  const mine = page.locator('li[aria-current="true"]').filter({ hasText: "Trainer" }).filter({ visible: true })
  await expect(mine).toBeVisible()
  await expect(mine).toContainText("#12")
})
