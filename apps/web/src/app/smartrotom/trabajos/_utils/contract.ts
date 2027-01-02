import type { Frame } from "../_components/model"
import { moduleOf, MOVES, type Job, type JobMove, type Move } from "./job"

/** The list of contracts: what can be opened and the pages around it. */
export type ContractRow = { id: string; short: string; from: string; to: string; amount: number | null; raw: string }
export type Pages = { previous: string | null; next: string | null }

/** «a1b2c3 · hanakko → sakura · 300 ₽» */
export function contractRows(frame: Frame | null): ContractRow[] {
  return Object.entries(frame?.actions ?? {}).flatMap(([cmd, raw]) => {
    if (!cmd.startsWith("view:")) return []
    const m = /^(\S+) · (.+?) → (.+?) · (\d+) ₽$/.exec(raw)
    return [{ id: cmd.slice(5), short: m?.[1] ?? "", from: m?.[2] ?? "", to: m?.[3] ?? "", amount: m ? Number(m[4]) : null, raw }]
  })
}

/** The other pages of a list, of contracts or of buses. Which is which is told from the page that is open. */
export function pagesOf(frame: Frame | null, offset: number): Pages {
  const pages = Object.keys(frame?.actions ?? {}).flatMap((cmd) => (/^list:\d+$/.test(cmd) ? [Number(cmd.slice(5))] : []))
  const before = pages.find((n) => n < offset)
  const after = pages.find((n) => n > offset)
  return { previous: before === undefined ? null : `list:${before}`, next: after === undefined ? null : `list:${after}` }
}

export const LOT_STATES = ["origin", "bank", "aboard", "wait", "review", "return", "receive", "gone", "paid", "refunded"] as const
export type LotState = (typeof LOT_STATES)[number]
export type ContractLot = { index: number; label: string; amount: number | null; state: LotState | null; raw: string; depot: string; rule: string }

/** What happens to one lot. The ones that settle it ask for a reason. */
export const LOT_MOVES = ["confirm", "dispute", "pay", "refund", "claim"] as const
export type LotMove = (typeof LOT_MOVES)[number]
export const NEEDS_REASON: readonly string[] = ["dispute", "pay", "refund"] satisfies LotMove[]

export type Contract = {
  id: string
  version: number
  from: string
  to: string
  metres: number | null
  amount: number | null
  module: string
  locker: boolean | null
  /** ISO date the offer ends. */
  until: string | null
  phase: string
  recipient: string | null
  carrier: string | null
  settled: { paid: number; refunded: number; held: number } | null
  lots: ContractLot[]
  /** Lines nobody here knows how to read. They are shown as they came. */
  other: string[]
  publish: string | null
  accept: string | null
  cancel: string | null
  /** What the carrier does on the road: it belongs to Movilidad. */
  moves: JobMove[]
  lotMoves: { cmd: string; move: LotMove; lot: number }[]
  carrying: boolean
}

const LOT_STATE: [RegExp, LotState][] = [
  [/^Origen$/, "origin"],
  [/^Liquidando$/, "bank"],
  [/^Espera recepción$/, "wait"],
  [/^En disputa$/, "review"],
  [/^Retirar en destino$/, "receive"],
  [/^Retirar en /, "return"],
  [/^Retirado$/, "gone"],
  [/^A bordo$/, "aboard"],
]

/**
 * One contract. The server writes it in lines of text, so each known one is read for its data and the rest is kept as it
 * came: a new line on the server is never lost, and a changed one never turns into a wrong number.
 */
export function readContract(frame: Frame | null): Contract | null {
  if (!frame?.id || !frame.lines?.length) return null
  const c: Contract = {
    id: frame.id,
    version: frame.version ?? 0,
    from: "",
    to: "",
    metres: null,
    amount: null,
    module: "",
    locker: null,
    until: null,
    phase: "",
    recipient: null,
    carrier: null,
    settled: null,
    lots: [],
    other: [],
    publish: null,
    accept: null,
    cancel: null,
    moves: [],
    lotMoves: [],
    carrying: false,
  }
  for (const line of frame.lines) {
    let m: RegExpExecArray | null
    const last = c.lots[c.lots.length - 1]
    if ((m = /^(.+?) → (.+?) · (\d+) m · (\d+) ₽$/.exec(line))) {
      c.from = m[1]
      c.to = m[2]
      c.metres = Number(m[3])
      c.amount = Number(m[4])
    } else if ((m = /^(\S+) · \d+ huecos · (Taquilla pactada|Recepción personal)$/.exec(line))) {
      c.module = m[1]
      c.locker = m[2] === "Taquilla pactada"
    } else if ((m = /^Oferta hasta (\S+) · (.+)$/.exec(line))) {
      c.until = m[1]
      c.phase = m[2]
    } else if ((m = /^Para (\S+)$/.exec(line))) c.recipient = m[1]
    else if ((m = /^Transportista (\S+)$/.exec(line))) c.carrier = m[1]
    else if ((m = /^Pagado (\d+) · Devuelto (\d+) · Retenido (\d+) ₽$/.exec(line))) c.settled = { paid: Number(m[1]), refunded: Number(m[2]), held: Number(m[3]) }
    else if (/^Precinto /.test(line)) continue
    else if (/^Devuelve en origen/.test(line)) c.carrying = true
    else if ((m = /^L(\d+) · (.+) · (\d+) ₽ · (.+)$/.exec(line))) {
      const state = LOT_STATE.find(([test]) => test.test(m![4]))?.[1] ?? null
      c.lots.push({ index: Number(m[1]), label: m[2].replace(/ \([^()]*\)$/, ""), amount: Number(m[3]), state, raw: m[4], depot: state === "return" ? m[4].slice("Retirar en ".length) : "", rule: "" })
    } else if (last && (m = /^(Pagado|Devuelto) #/.exec(line))) {
      // A settled lot can still be waiting to be picked up, and that is what its owner needs to know.
      if (last.state === "gone" || last.state === null) last.state = m[1] === "Pagado" ? "paid" : "refunded"
    } else if (last && /^Mín\. /.test(line)) last.rule = line
    else c.other.push(line)
  }
  for (const cmd of Object.keys(frame.actions ?? {})) {
    const [move, , , index] = cmd.split(":")
    const full = `private:${cmd}`
    if (move === "publish") c.publish = full
    else if (move === "accept") c.accept = full
    else if (move === "cancel") c.cancel = full
    else if ((LOT_MOVES as readonly string[]).includes(move)) c.lotMoves.push({ cmd: full, move: move as LotMove, lot: Number(index) + 1 })
    else if (MOVES.includes(move as Move)) c.moves.push({ cmd: full, move: move as Move, lot: c.lots.length > 1 && move !== "load" && move !== "quit" ? Number(index) + 1 : undefined })
  }
  c.carrying ||= c.moves.length > 0
  return c
}

/** The contract the player is carrying, told the same way as a parcel. */
export function contractJob(frame: Frame | null): Job | null {
  const c = readContract(frame)
  if (!c?.carrying) return null
  const going = c.moves.some((m) => m.move === "load" || m.move === "quit")
  const aboard = c.moves.some((m) => m.move === "deliver")
  return {
    kind: "contract",
    id: c.id,
    from: c.from,
    to: c.to,
    stage: going ? 0 : aboard ? 1 : 2,
    next: { site: going ? c.from : c.to, at: null },
    returning: false,
    pay: c.amount ?? 0,
    vehicle: moduleOf(c.module)?.vehicle ?? c.module,
    waiting: false,
    until: null,
    moves: c.moves,
  }
}
