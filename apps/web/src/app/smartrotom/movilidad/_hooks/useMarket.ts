import { useCallback, useEffect, useRef, useState } from "react"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"
import { mcefQuery } from "@/services/mcef/mcefHelper"

export type Listing = {
  ticket: string
  model: string
  price: number
  fee: number
  net: number
  state: "LISTED" | "SIGNED" | "PENDING" | "PAID"
  /** Whether the player is on that side of the sale. The server never names the other one. */
  seller: boolean
  buyer: boolean
  finish: string
  /** The odometer of the vehicle, in kilometres. */
  distance?: number
  damage?: number
  bay: string
  /** Milliseconds the signature still holds. */
  remaining: number
}
export type ServiceLoan = { ticket: string; label: string; state: string; manager: boolean; service: string }
export type Board = {
  enabled: boolean
  ok: boolean
  sales: boolean
  buyback: boolean
  fleet: boolean
  claim?: "PENDING" | "WAITING" | "COLLECTED"
  frozen?: boolean
  paymentPending?: boolean
  custody?: string
  place?: string
  cost?: number
  rate?: string
  quote?: number
  proposal?: string
  loans: ServiceLoan[]
  cards: Listing[]
  bays: string[]
}
export type MarketAction = "marketQuote" | "marketRetire" | "marketList" | "marketSign" | "marketConfirm" | "marketCancel" | "marketClaim" | "marketInvite" | "marketFleet"
export type MarketOrder = { ticket?: string; value?: string; name?: string }
export type MarketNotice = "denied" | "waiting" | "collected" | "lost" | "ok"

/** A signature lasts a minute: with the shop open, the buyer has to see it while there is time to pay. */
const SHOP_MS = 8000
/** How long the city holds the price it offers for a vehicle. */
export const QUOTE_MS = 60_000

/**
 * The vehicle market: what others sell, what the chosen vehicle can be sold for, the pound and the service vehicles.
 * Every write goes once. When its answer is lost the board stays shut until a reading says how it ended.
 */
export function useMarket(enabled: boolean, ref: string | undefined, watching: boolean, onChange: () => void) {
  const [board, setBoard] = useState<Board | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<MarketNotice | null>(null)
  const [offer, setOffer] = useState<{ ticket: string; amount: number } | null>(null)
  const gate = useRef(0)
  const reading = useRef(false)
  const writing = useRef(false)
  const changed = useRef(onChange)
  useEffect(() => {
    changed.current = onChange
  })

  const request = useCallback(
    async (action?: MarketAction, order: MarketOrder = {}) => {
      if (!enabled || writing.current || (!action && reading.current)) return
      const mine = ++gate.current
      reading.current = true
      if (action) {
        writing.current = true
        setBusy(true)
        setNotice(null)
      }
      try {
        const { data, error } = await mcefQuery<Board>("ROAD_SERVICE", { action: action ?? "market", ...order, ref })
        if (mine !== gate.current || (!action && error)) return
        if (error || !data) {
          setBoard(null)
          setNotice("lost")
          return
        }
        setBoard(data.enabled ? data : null)
        if (!action) return
        if (data.proposal && data.quote !== undefined) setOffer({ ticket: data.proposal, amount: data.quote })
        else setOffer(null)
        setNotice(!data.ok ? "denied" : data.claim === "WAITING" ? "waiting" : data.claim === "COLLECTED" ? "collected" : action === "marketQuote" ? null : "ok")
        if (data.ok && action !== "marketQuote") changed.current()
      } finally {
        if (mine === gate.current) {
          reading.current = false
          writing.current = false
          setBusy(false)
        }
      }
    },
    [enabled, ref],
  )

  useEffect(() => {
    setNotice(null)
    setOffer(null)
    void request()
    return () => {
      gate.current++
      reading.current = false
      writing.current = false
      setBusy(false)
    }
  }, [request])
  useEffect(() => {
    if (!offer) return
    const timer = setTimeout(() => setOffer(null), QUOTE_MS)
    return () => clearTimeout(timer)
  }, [offer])
  usePollWhileVisible(() => void request(), SHOP_MS, enabled && watching)

  return { board, busy, notice, offer, dropOffer: () => setOffer(null), send: (action: MarketAction, order?: MarketOrder) => void request(action, order), refresh: () => void request() }
}

export type Market = ReturnType<typeof useMarket>
