// @vitest-environment jsdom
import { createElement as h } from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { afterEach, expect, it } from "vitest"
import { TnPairings } from "./TnPairings"
import { TnMatchLink, TournamentAddress } from "./TnMatchLink"
import type { TnMatch } from "./tournaments-util"
import es from "../../../../../locales/es/torneos.json"

afterEach(cleanup)

function show(match: TnMatch) {
  render(h(NextIntlClientProvider, {
    locale: "es", messages: es, timeZone: "UTC",
    children: h(TournamentAddress.Provider, { value: {slug:"copa", phase:5} },
      h(TnMatchLink, { match, round: 3 }, "2")),
  }))
}
const match = { id: 21, top: { name: "Ana" }, bot: { name: "Juan" } } as TnMatch

it("preserves phase and round and names both players for screen readers", () => {
  show(match)
  expect(screen.getByRole("link", {name: "Ver partida entre Ana y Juan"}).getAttribute("href"))
    .toBe("/torneos/copa/partida/21?phase=5&round=3")
})

it("does not make a bye a playable link", () => {
  show({...match, bot: null})
  expect(screen.queryByRole("link")).toBeNull()
  expect(screen.getByText("2")).toBeTruthy()
})

it("opens the ninth round on phones and updates links when changing rounds", () => {
  const rounds = Array.from({ length: 9 }, (_, i) => ({
    round: i + 1,
    matches: [{ ...match, id: i + 1 }],
  }))
  render(h(NextIntlClientProvider, {
    locale: "es", messages: es, timeZone: "UTC",
    children: h(TournamentAddress.Provider, { value: { slug: "copa", phase: 5 } },
      h(TnPairings, { rounds })),
  }))
  const selector = screen.getByRole("combobox", { name: "Ronda" }) as HTMLSelectElement
  expect(selector.value).toBe("9")
  fireEvent.change(selector, { target: { value: "2" } })
  expect(screen.getByRole("link", { name: "Ver partida entre Ana y Juan" }).getAttribute("href"))
    .toBe("/torneos/copa/partida/2?phase=5&round=2")
})
