import { describe, expect, it } from "vitest"
import type { Movement } from "../_types"
import { csvField, csvFilename, movementsToCsv, type CsvLabels } from "./csv"

const LABELS: CsvLabels = {
  ref: "Referencia", date: "Fecha", account: "Cuenta", counterparty: "Contraparte", concept: "Concepto",
  kind: "Tipo", amount: "Importe", balance: "Saldo", in: "Entrada", out: "Salida", internal: "Interno",
}

function mv(over: Partial<Movement> = {}): Movement {
  return {
    id: 1, ref: "SB-1", date: new Date(2026, 11, 10, 18, 5).toISOString(), amount: 250, reason: "Transferencia",
    type: "TRANSFERENCIA", direction: "out", internal: false, accountId: 1, accountName: "Principal",
    counterparty: "Ash", counterpartyType: "MAIN", counterpartyAccountId: 50, category: "transfer",
    balanceAfter: 750, relatedLink: null, raw: {} as Movement["raw"], ...over,
  }
}

describe("csvField", () => {
  it("leaves plain text alone", () => {
    expect(csvField("Compra en tienda")).toBe("Compra en tienda")
  })

  it("quotes commas, semicolons, quotes and line breaks, doubling inner quotes", () => {
    expect(csvField("a,b")).toBe('"a,b"')
    expect(csvField("a;b")).toBe('"a;b"')
    expect(csvField('dijo "hola"')).toBe('"dijo ""hola"""')
    expect(csvField("uno\ndos")).toBe('"uno\ndos"')
  })

  it("neutralises a leading formula character", () => {
    expect(csvField("=SUM(A1)")).toBe("'=SUM(A1)")
    expect(csvField("+34 600")).toBe("'+34 600")
    expect(csvField("-5")).toBe("'-5")
    expect(csvField("@cmd")).toBe("'@cmd")
    expect(csvField("\t=x")).toBe("'\t=x")
  })

  it("guards first and quotes second when both apply", () => {
    expect(csvField("=A1,B1")).toBe('"\'=A1,B1"')
  })
})

describe("movementsToCsv", () => {
  it("is only the header row for an empty set", () => {
    expect(movementsToCsv([], LABELS)).toBe("Referencia,Fecha,Cuenta,Contraparte,Concepto,Tipo,Importe,Saldo")
  })

  it("writes one CRLF row per movement with a signed amount and local time", () => {
    const csv = movementsToCsv([mv(), mv({ id: 2, ref: "SB-2", direction: "in", amount: 40, balanceAfter: 790 })], LABELS)
    const lines = csv.split("\r\n")
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe("SB-1,2026-12-10 18:05,Principal,Ash,Transferencia,Salida,-250,750")
    expect(lines[2]).toBe("SB-2,2026-12-10 18:05,Principal,Ash,Transferencia,Entrada,40,790")
  })

  it("keeps a move between own accounts unsigned and labelled Interno", () => {
    const line = movementsToCsv([mv({ internal: true, amount: 100 })], LABELS).split("\r\n")[1]
    expect(line).toContain(",Interno,100,")
  })

  it("escapes a hostile concept and counterparty", () => {
    const line = movementsToCsv([mv({ reason: '=HYPERLINK("x","y"), hola', counterparty: "A,B" })], LABELS).split("\r\n")[1]
    expect(line).toContain(`"'=HYPERLINK(""x"",""y""), hola"`)
    expect(line).toContain('"A,B"')
  })
})

describe("csvFilename", () => {
  it("has no range for an empty set", () => {
    expect(csvFilename([])).toBe("starbank-movimientos.csv")
  })

  it("names the first and last day", () => {
    const a = mv({ date: new Date(2026, 10, 2, 9).toISOString() })
    const b = mv({ date: new Date(2026, 11, 10, 20).toISOString() })
    expect(csvFilename([b, a])).toBe("starbank-movimientos-2026-11-02_2026-12-10.csv")
  })

  it("uses one date when everything is the same day", () => {
    expect(csvFilename([mv()])).toBe("starbank-movimientos-2026-12-10.csv")
  })
})
