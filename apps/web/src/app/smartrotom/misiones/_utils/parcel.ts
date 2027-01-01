export function parcelState(status: "pendiente" | "entregando" | "recogido", handed: boolean, waiting: boolean) {
  if (status === "recogido") return "done"
  if (waiting) return "sending"
  if (status === "entregando") return handed ? "delay" : "delivering"
  return handed ? "finish" : "collect"
}
