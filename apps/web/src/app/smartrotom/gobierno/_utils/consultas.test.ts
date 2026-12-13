import { describe, expect, it } from "vitest"
import type { Consulta } from "../_types"
import { hasConsultaErrors, isConsultaOpen, leadingOptions, sharePercent, validateConsulta } from "./consultas"

const NOW = Date.parse("2026-12-13T12:00:00Z")
const ok = { question: "¿Abrimos un segundo mercado?", context: "Más puestos para los vendedores del pueblo.", options: ["Sí", "No", "Solo fines de semana"], closes: "2026-12-20T20:00" }

describe("validateConsulta", () => {
  it("accepts a complete consulta", () => {
    expect(hasConsultaErrors(validateConsulta(ok, NOW))).toBe(false)
  })
  it("refuses short text and counts trimmed length", () => {
    const e = validateConsulta({ ...ok, question: "  ¿Sí?  ", context: "corto" }, NOW)
    expect(e.question).toBe("short")
    expect(e.context).toBe("short")
  })
  it("refuses empty, overlong and duplicate options case-insensitively", () => {
    const e = validateConsulta({ ...ok, options: ["Sí", "sí ", ""] }, NOW)
    expect(e.options).toEqual([undefined, "duplicate", "empty"])
    expect(validateConsulta({ ...ok, options: ["x".repeat(81), "No", "Tal"] }, NOW).options[0]).toBe("long")
  })
  it("refuses a missing or past close time", () => {
    expect(validateConsulta({ ...ok, closes: "" }, NOW).closes).toBe("required")
    expect(validateConsulta({ ...ok, closes: "2020-01-01T00:00" }, NOW).closes).toBe("past")
  })
})

describe("consulta helpers", () => {
  it("is open only while the server says so and the close time is ahead", () => {
    expect(isConsultaOpen({ status: "open", expiresAt: "2026-12-20T00:00:00Z" }, NOW)).toBe(true)
    expect(isConsultaOpen({ status: "open", expiresAt: "2026-12-01T00:00:00Z" }, NOW)).toBe(false)
    expect(isConsultaOpen({ status: "closed", expiresAt: "2026-12-20T00:00:00Z" }, NOW)).toBe(false)
  })
  it("rounds shares and survives an empty count", () => {
    expect(sharePercent(1, 3)).toBe(33)
    expect(sharePercent(0, 0)).toBe(0)
  })
  it("names the leading options only when counts are visible and someone voted", () => {
    const c = (votes: Array<number | null>): Pick<Consulta, "options"> => ({ options: votes.map((v, index) => ({ index, label: String(index), votes: v })) })
    expect(leadingOptions(c([1, 4, 4]))).toEqual([1, 2])
    expect(leadingOptions(c([0, 0, 0]))).toEqual([])
    expect(leadingOptions(c([null, null, null]))).toEqual([])
  })
})
