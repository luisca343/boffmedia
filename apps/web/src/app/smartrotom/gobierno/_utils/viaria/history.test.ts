import { describe, expect, it } from "vitest"
import type { AuditEntry } from "../../_types/viaria"
import { filterAudit, newestFirst, objectExists, pageOf, roadCodeOf } from "./history"
import { actionSlug, KNOWN_ACTIONS } from "./actions"
import { ensayo } from "./__fixtures__/ensayo"
import { startWork, finishWork } from "./works"

const ctx = { actor: "Luis", at: "2026-12-18T09:00:00Z" }
const label = (a: string) => `[${a}]`

function history() {
  const started = startWork(ensayo(), "w-1", ctx)
  if (!started.ok) throw new Error("start")
  const done = finishWork(started.network, "w-1", { actor: "Ana", at: "2026-12-19T09:00:00Z", reason: "Fin" })
  if (!done.ok) throw new Error("finish")
  return done.network
}

describe("historial", () => {
  it("ordena de la versión más nueva a la más antigua sin tocar la entrada", () => {
    const audit: AuditEntry[] = history().audit
    const sorted = newestFirst(audit)
    expect(sorted.map((e) => e.version)).toEqual([19, 18])
    expect(audit.map((e) => e.version)).toEqual([18, 19])
  })

  it("busca por acción, motivo, responsable y vía del objeto", () => {
    const net = history()
    expect(filterAudit(net, net.audit, "ana", label).map((e) => e.version)).toEqual([19])
    expect(filterAudit(net, net.audit, "work.active", label).map((e) => e.version)).toEqual([18])
    expect(filterAudit(net, net.audit, "W-34", label)).toHaveLength(2)
    expect(filterAudit(net, net.audit, "   ", label)).toHaveLength(2)
  })

  it("resuelve la vía de un objeto y su existencia en la red actual", () => {
    const net = ensayo()
    expect(roadCodeOf(net, "s1")).toBe("W-34")
    expect(roadCodeOf(net, "w-1")).toBe("W-34")
    expect(roadCodeOf(net, "no-existe")).toBe("")
    expect(objectExists(net, "s1")).toBe(true)
    expect(objectExists(net, "w-99")).toBe(false)
  })

  it("pagina con la página acotada al rango existente", () => {
    const items = Array.from({ length: 10 }, (_, i) => i)
    expect(pageOf(items, 2, 4)).toEqual({ items: [4, 5, 6, 7], page: 2, pages: 3 })
    expect(pageOf(items, 9, 4).page).toBe(3)
    expect(pageOf([], 1, 4)).toEqual({ items: [], page: 1, pages: 1 })
  })
})

describe("claves de acción", () => {
  it("cada acción conocida tiene su clave y las desconocidas caen en genérica", () => {
    expect(actionSlug("work.active")).toBe("work_active")
    expect(actionSlug("cause.add.cut")).toBe("cause_add_cut")
    expect(actionSlug("algo.nuevo")).toBe("unknown")
  })

  it("todas las acciones conocidas están traducidas en ES y EN", async () => {
    const { readFileSync } = await import("node:fs")
    const { join } = await import("node:path")
    for (const loc of ["es", "en"]) {
      const file = join(__dirname, "../../../../../../locales", loc, "smartrotom/boletin.json")
      const json = JSON.parse(readFileSync(file, "utf8")) as { boletin: { viaria: { history: { actions: Record<string, string> } } } }
      const keys = json.boletin.viaria.history.actions
      for (const action of KNOWN_ACTIONS) expect(keys[actionSlug(action)], `${loc}: ${action}`).toBeTruthy()
    }
  })
})
