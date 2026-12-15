import { describe, expect, it } from "vitest"
import { toPuesto } from "../_hooks/queries"

const listing = (over: Record<string, unknown> = {}) => ({
  id: 5,
  code: "WP-5",
  kind: "mon",
  format: "fixed",
  status: "activo",
  title: "Garchomp",
  price: 9000,
  value: 8000,
  seller: { uuid: "me", username: "Yo" },
  escrow: true,
  mons: [],
  items: [],
  createdAt: "2026-12-10T10:00:00Z",
  ...over,
})

describe("toPuesto", () => {
  it("maps rows with the owner-only numbers, counts and KPIs", () => {
    const p = toPuesto(
      {
        items: [listing({ views: 12, saves: 3 }), listing({ id: 6, status: "vendido", soldPrice: 8500, soldAt: "2026-12-12T10:00:00Z" })],
        total: 14,
        counts: { activo: 5, pausado: 1, vendido: 7, todos: 14 },
        kpis: { enVenta: 5, vendidoMes: 21000, valoracion: 64000, porCobrar: 9000 },
      },
      {},
      2,
      12,
    )
    expect(p.rows).toHaveLength(2)
    expect(p.rows[0]).toMatchObject({ views: 12, saves: 3, soldPrice: null, soldAt: null })
    expect(p.rows[1]).toMatchObject({ soldPrice: 8500, soldAt: "2026-12-12T10:00:00Z" })
    expect(p.rows[1].listing.status).toBe("vendido")
    expect(p.total).toBe(14)
    expect(p.page).toBe(2)
    expect(p.limit).toBe(12)
    expect(p.counts).toEqual({ activo: 5, pausado: 1, vendido: 7, todos: 14 })
    expect(p.kpis).toEqual({ enVenta: 5, vendidoMes: 21000, valoracion: 64000, porCobrar: 9000 })
  })

  it("accepts plural tab keys in counts and survives an empty body", () => {
    const p = toPuesto({ counts: { activos: 2, pausados: 0, vendidos: 1, todos: 3 } }, {}, 1, 12)
    expect(p.counts).toEqual({ activo: 2, pausado: 0, vendido: 1, todos: 3 })
    expect(p.rows).toEqual([])
    expect(p.kpis).toEqual({ enVenta: 0, vendidoMes: 0, valoracion: 0, porCobrar: 0 })
    expect(toPuesto(null, {}, 1, 12).total).toBe(0)
  })
})
