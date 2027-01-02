import { expect, it } from "vitest"
import { createTranslator } from "next-intl"
import es from "../../../../locales/es/smartrotom/common.json"
import en from "../../../../locales/en/smartrotom/common.json"
import { allPrevious, mixedNotice, type Extra, type ParcelText } from "./mixedNotice"

const text = (locale: string) =>
  createTranslator({
    locale,
    messages: locale === "es" ? es : en,
    namespace: "smartrotom.rewards.parcel",
  }) as ParcelText

const cash = { tipo: "dinero", cantidad: 1200 } as const
const item = { tipo: "objeto", nombre: "Farol", cantidad: 3, estado: "pendiente" } as const
const old = { tipo: "titulo", nombre: "Ya conocido", previo: true } as const
const app = { name: "PC", estado: "sin_sitio" }
it("keeps a single action, respects concealed balances and omits old prizes", () => {
  for (const locale of ["en", "es"]) {
    const m = mixedNotice([app], [cash, old, item], locale, true, text(locale))
    expect(m.box).toBe(true)
    expect(m.apps).toBe(false)
    expect(m.body).toContain("•••••")
    expect(m.body).toContain("PC")
    expect(m.body).not.toContain(old.nombre)
    expect(m.title).toContain("3")
    const past = mixedNotice([app], [{ ...item, estado: "recogido" }], locale, false, text(locale))
    expect(past.box).toBe(false)
    expect(past.apps).toBe(true)
    expect(past.body).toContain("Farol")
    expect(mixedNotice([], [cash], locale, false, text(locale)).title).toContain("1\u202f200")
  }
})
it("does not suppress a new payment when all apps were owned", () => {
  const prior = [{ ...app, estado: "ya_tenido" }]
  expect(allPrevious(prior, [old])).toBe(true)
  expect(allPrevious(prior, [old, cash])).toBe(false)
  expect(allPrevious([], [])).toBe(false)
})
it("checks combinations of apps, titles, money and parcels in both languages", () => {
  const options: Extra[][] = [
    [old, { ...old, previo: false }, { tipo: "revision" }],
    [cash, { tipo: "revision" }],
    [item, { ...item, estado: "recogido" }, { ...item, estado: "entregando" }],
    [{ ...item, cantidad: 1 }],
  ]
  let count = 0
  for (const locale of ["en", "es"])
    for (const a of ["sin_sitio", "concedido", "ya_tenido", ""])
      for (const b of ["sin_sitio", "concedido", "ya_tenido", ""])
        for (let mask = 0; mask < 96; mask++) {
          const extras: Extra[] = []
          let n = mask
          for (const row of options) {
            const choice = n % (row.length + 1)
            if (choice) extras.push(row[choice - 1])
            n = Math.floor(n / (row.length + 1))
          }
          const apps = [a, b].flatMap((estado, i) => (estado ? [{ estado, name: "App" + i }] : []))
          const m = mixedNotice(apps, extras, locale, true, text(locale))
          expect(m.box).toBe(extras.some((p) => p.tipo === "objeto" && p.estado === "pendiente"))
          expect(m.title + " " + m.body).not.toMatch(/undefined|NaN|1200/)
          count++
        }
  expect(count).toBe(3072)
})
