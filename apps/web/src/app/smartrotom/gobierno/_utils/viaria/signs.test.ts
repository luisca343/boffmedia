import { describe, expect, it } from "vitest"
import { brokenSignRefs, cartelDirection, hasSignErrors, signDirectionOf, signLinks, signStages, validateSignDraft, type SignDraft } from "./signs"
import { inventory } from "./__fixtures__/ensayo"

const draft = (over: Partial<SignDraft> = {}): SignDraft => ({
  id: null,
  name: "Salida de Tulipán",
  roadCode: "W-34",
  rows: [{ destination: "Villa Oeste", distance: "780", direction: "straight" }],
  ...over,
})

describe("carteles: validación", () => {
  it("acepta un cartel de una a cuatro filas útiles", () => {
    expect(hasSignErrors(validateSignDraft(draft()))).toBe(false)
    const four = draft({ rows: Array.from({ length: 4 }, (_, i) => ({ destination: `D${i}`, distance: "10", direction: "exit" as const })) })
    expect(hasSignErrors(validateSignDraft(four))).toBe(false)
  })

  it("rechaza cero o más de cuatro filas", () => {
    expect(validateSignDraft(draft({ rows: [] })).rowCount).toBe("min")
    const five = draft({ rows: Array.from({ length: 5 }, () => ({ destination: "D", distance: "1", direction: "left" as const })) })
    expect(validateSignDraft(five).rowCount).toBe("max")
  })

  it("exige destino y distancia entera positiva por fila", () => {
    const errors = validateSignDraft(
      draft({
        rows: [
          { destination: " ", distance: "10", direction: "straight" },
          { destination: "Puente", distance: "12.5", direction: "right" },
          { destination: "Mirador", distance: "0", direction: "exit" },
        ],
      }),
    )
    expect(errors.rows?.[0]).toEqual({ destination: "required" })
    expect(errors.rows?.[1]).toEqual({ distance: "invalid" })
    expect(errors.rows?.[2]).toEqual({ distance: "invalid" })
  })

  it("exige nombre y código de vía", () => {
    expect(validateSignDraft(draft({ name: "", roadCode: "" }))).toMatchObject({ name: "required", roadCode: "required" })
  })
})

describe("carteles: dirección y enlaces", () => {
  it("guarda la dirección por nombre y la traduce al parámetro del cartel", () => {
    expect(cartelDirection("straight")).toBe("recto")
    expect(cartelDirection("left")).toBe("left")
    expect(cartelDirection("right")).toBe("right")
    expect(cartelDirection("exit")).toBe("down")
    expect(signDirectionOf("down")).toBe("exit")
    expect(signDirectionOf("arriba")).toBeNull()
  })

  it("lista los elementos vinculados y las referencias rotas tras una retirada", () => {
    const net = inventory()
    const withSign = net.assets.find((a) => a.signId)
    if (!withSign || !withSign.signId) throw new Error("fixture without a sign link")
    expect(signLinks(net, withSign.signId).length).toBeGreaterThan(0)
    const without = { ...net, signs: net.signs.filter((s) => s.id !== withSign.signId) }
    expect(brokenSignRefs(without).map((a) => a.id)).toContain(withSign.id)
  })

  it("distingue diseño guardado, asignación y panel activo", () => {
    const net = inventory()
    const linked = net.assets.find((a) => a.signId)?.signId ?? ""
    expect(signStages(net, linked, new Set())).toEqual(["saved", "assigned"])
    expect(signStages(net, linked, new Set([linked]))).toEqual(["saved", "assigned", "live"])
  })
})
