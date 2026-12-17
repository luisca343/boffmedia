"use client"

import type { ReactNode } from "react"

const SECTIONS = ["Plano", "Carreteras", "Inventario", "Carteles", "Rotondas", "Incidencias", "Obras", "Vista GPS", "Historial"]

/**
 * A full Gobierno page at 1480 × 892, as the real screen draws it: the page title and its nine tabs on one line
 * (the open-incident count on Incidencias), then the workspace of the view. The tabs are static text here, not
 * navigation; the workspace carries its own section bar and status line.
 */
export function GbFullFrame({ active, incidents, children }: { active: string; incidents?: number; children: ReactNode }) {
  return (
    <div className="flex w-[1480px] max-w-none flex-col" style={{ height: 892, background: "var(--g)", color: "var(--i)", padding: "22px 32px 22px" }}>
      <div className="flex flex-wrap items-end gap-x-8" style={{ paddingLeft: 0 }}>
        <h3 className="h1" style={{ margin: 0, fontSize: 40, paddingBottom: 6 }}>
          Red viaria
        </h3>
        <nav aria-label="Secciones de Red viaria" className="flex flex-wrap items-end gap-x-6">
          {SECTIONS.map((s) => {
            const on = s === active
            const count = s === "Incidencias" && incidents ? incidents : 0
            return (
              <span
                key={s}
                aria-current={on ? "page" : undefined}
                style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 0 9px", fontSize: 16, fontWeight: on ? 700 : 500, color: on ? "var(--i)" : "var(--m)", background: on ? "var(--h2)" : "transparent", borderBottom: on ? "3px solid var(--ok)" : "3px solid transparent", paddingLeft: on ? 10 : 0, paddingRight: on ? 10 : 0 }}
              >
                {s}
                {count > 0 && (
                  <span style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 999, background: "var(--bad)", color: "#fff", font: "600 12px var(--mono)", display: "inline-grid", placeItems: "center" }}>{count}</span>
                )}
              </span>
            )
          })}
        </nav>
      </div>
      <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden" style={{ border: "1px solid var(--h)", background: "var(--p)" }}>
        {children}
      </div>
    </div>
  )
}
