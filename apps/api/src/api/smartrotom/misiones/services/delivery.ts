export type Delivery = { estado: "pendiente" } | { estado: "confirmada"; lineas: { app: string; estado: "concedido" | "sin_sitio" | "ya_tenido" }[] }

export function readDelivery(value: unknown): Delivery | undefined {
  if (!value || typeof value !== "object" || !("estado" in value)) return undefined
  if (value.estado === "pendiente") return { estado: "pendiente" }
  if (value.estado !== "confirmada" || !("lineas" in value) || !Array.isArray(value.lineas)
    || !value.lineas.length || value.lineas.length > 64) return undefined
  const apps = new Set<string>()
  const lineas: Extract<Delivery, { estado: "confirmada" }>["lineas"] = []
  for (const line of value.lineas) {
    if (typeof line?.app !== "string" || !/^[a-z0-9_-]{1,64}$/.test(line.app) || apps.has(line.app)
      || !["concedido", "sin_sitio", "ya_tenido"].includes(line.estado)) return undefined
    apps.add(line.app)
    lineas.push({ app: line.app, estado: line.estado })
  }
  return { estado: "confirmada", lineas }
}
