import { expect, it } from "vitest"
import { readDelivery } from "./delivery"

it("hides private reasons and rejects unknown receipts", () => {
  expect(readDelivery({ estado: "pendiente", motivo: "revision" })).toEqual({ estado: "pendiente" })
  const line = { app: "pc", estado: "concedido" }
  for (const lineas of [[], [null], [line, line], [{ app: "pc", estado: "hidden" }]]) {
    expect(readDelivery({ estado: "confirmada", lineas })).toBeUndefined()
  }
  expect(readDelivery({ estado: "confirmada", lineas: [{ ...line, private: true }] }))
    .toEqual({ estado: "confirmada", lineas: [line] })
})
