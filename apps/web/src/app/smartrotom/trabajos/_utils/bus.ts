import type { Frame } from "../_components/model"

export type BusState = "depot" | "relief" | "moving" | "out"
export type BusRow = { id: string; name: string; state: BusState | null; to: string; raw: string }
export type BusLine = { code: string; schedule: string; stops: string[] }
export type BusLeg = { from: string; to: string; metres: number; pay: number; at: { x: number; z: number } | null }
export const BUS_MOVES = ["take", "unpaid", "go", "open", "relief", "bell", "spawn"] as const
export type BusMove = (typeof BUS_MOVES)[number]
export type Bus = { id: string; towards: string; next: string; door: "open" | "closed" | null; aboard: number | null; standing: number | null; asked: boolean; stopped: boolean; paid: boolean | null; legs: BusLeg[]; runs: string[]; other: string[]; moves: { cmd: string; move: BusMove }[] }

/** «P254 · Ponchu gratuito · cada hora» and «Hanakko ↔ Cruce ↔ Sakura» */
export function busLine(frame: Frame | null): BusLine | null {
  const [head, route] = frame?.lines ?? []
  const parts = head?.split(" · ") ?? []
  const stops = route?.split(" ↔ ") ?? []
  return parts.length >= 3 && stops.length > 1 ? { code: parts[0], schedule: parts.slice(2).join(" · "), stops } : null
}

/** «Ponchu 1 · Cabecera» */
export function busRows(frame: Frame | null): BusRow[] {
  return Object.entries(frame?.actions ?? {}).flatMap(([cmd, raw]) => {
    if (!cmd.startsWith("view:")) return []
    const at = raw.lastIndexOf(" · ")
    const name = at < 0 ? raw : raw.slice(0, at)
    const said = at < 0 ? "" : raw.slice(at + 3)
    const state = said === "Cabecera" ? "depot" : said === "Relevo" ? "relief" : said === "Fuera de servicio" ? "out" : said.startsWith("→ ") ? "moving" : null
    return [{ id: cmd.slice(5), name, state, to: state === "moving" ? said.slice(2) : "", raw }]
  })
}

export function readBus(frame: Frame | null): Bus | null {
  if (!frame?.id || !frame.lines?.length) return null
  const bus: Bus = { id: frame.id, towards: "", next: "", door: null, aboard: null, standing: null, asked: false, stopped: false, paid: null, legs: [], runs: [], other: [], moves: [] }
  // The first four lines are about the line itself, the same as in the list.
  for (const line of frame.lines.slice(4)) {
    let m: RegExpExecArray | null
    const leg = bus.legs[bus.legs.length - 1]
    if ((m = /^Sentido (.+) · Próxima (.+)$/.exec(line))) {
      bus.towards = m[1]
      bus.next = m[2]
    } else if ((m = /^Puerta (abierta|cerrada) · (\d+) viajeros · (\d+) de pie$/.exec(line))) {
      bus.door = m[1] === "abierta" ? "open" : "closed"
      bus.aboard = Number(m[2])
      bus.standing = Number(m[3])
    } else if (line === "PARADA SOLICITADA") bus.asked = true
    else if (/^Inmovilizado/.test(line)) bus.stopped = true
    else if (/^Cupo de esta expedición/.test(line)) bus.paid = true
    else if (/^Sin cupo/.test(line)) bus.paid = false
    else if ((m = /^(.+) → (.+) · (\d+) m · neto (\d+) ₽$/.exec(line))) bus.legs.push({ from: m[1], to: m[2], metres: Number(m[3]), pay: Number(m[4]), at: null })
    else if (leg && (m = /^Parada (-?\d+) -?\d+ (-?\d+) · /.exec(line))) leg.at = { x: Number(m[1]), z: Number(m[2]) }
    else if (/ · \d+ s · \d+ ₽ · /.test(line)) bus.runs.push(line)
    else bus.other.push(line)
  }
  for (const cmd of Object.keys(frame.actions ?? {})) {
    const move = cmd.split(":")[0]
    if ((BUS_MOVES as readonly string[]).includes(move)) bus.moves.push({ cmd: `bus:${cmd}`, move: move as BusMove })
  }
  return bus
}
