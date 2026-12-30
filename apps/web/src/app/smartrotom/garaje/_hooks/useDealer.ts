import { useCallback, useEffect, useRef, useState } from "react"
import { isMinecraft, mcefQuery } from "@/services/mcef/mcefHelper"
import { usePhoneOpen } from "./usePhoneOpen"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"

export type DealerModel = {
  model: string; name: string; price: number; reason: string; trial?: boolean
  seats: number; cargo: string; speed: string; type: string
  paint: Record<string, [string, string]>
}
export type Order = {
  kind?: "PURCHASE" | "REGISTRATION" | "PAINT"; previous?: string
  ref: string; ticket: string; name: string; model: string; label: string; finish: string
  amount: number; plate?: string; created: number; state: string; status: string
  transaction: string; reversal: string
  sites: { site: string; blocks: number; x: number; z: number }[]
}
export type Drive = {
  open: boolean; wait: string; ref?: string; name?: string; warning?: string
  remaining?: number; distance?: number
}
type Frame = {
  drive?: Drive
  enabled: true; balance: number; x?: number; z?: number
  orders: Order[]; models: DealerModel[]; more: boolean; result: "read" | "ok" | "stale"
}

export function useDealer(enabled: boolean) {
  const [frame, setFrame] = useState<Frame | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [off, setOff] = useState(false)
  const [offset, setOffset] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [inHand, setInHand] = useState(false)
  const gate = useRef(0)
  const writing = useRef(false)
  const reading = useRef(false)

  const request = useCallback(async (start: number, order?: Order, automatic = false, finishDrive?: string) => {
    if (!enabled || !isMinecraft() || writing.current || (automatic && reading.current)) return
    const token = ++gate.current
    reading.current = true
    if (order || finishDrive) {
      writing.current = true
      setBusy(true)
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 6500) })
      const res = await Promise.race([
        mcefQuery<Frame | { enabled: false }>("ROAD_SERVICE", {
          action: finishDrive ? "dealerEnd" : order ? "dealerCancel" : "dealer", ref: finishDrive ?? order?.ref, ticket: order?.ticket, value: String(start),
        }), timeout,
      ])
      if (token !== gate.current) return
      if (automatic && !order && !finishDrive && res?.error === "phone_closed") return
      if (!res?.data || res.error) throw new Error("unavailable")
      const data = res.data
      if (!data.enabled || !Array.isArray(data.models) || !Array.isArray(data.orders)) {
        setFrame(null)
        setOff(true)
        return
      }
      setRefreshing(false)
      setOffset(start)
      setFrame(data)
      setNotice(data.result === "stale" ? (finishDrive ? "Esa prueba ya no está activa." : "El pedido ha cambiado. Revisa el recibo.") : "")
    } catch {
      if (token === gate.current) setNotice(finishDrive ? "No hemos recibido respuesta. Comprueba el estado de la prueba." : order
        ? "No hemos recibido respuesta. Actualiza el pedido antes de volver a cancelar."
        : "Sin conexión con el concesionario. Los datos pueden haber cambiado.")
    } finally {
      clearTimeout(timer)
      if (token === gate.current) {
        reading.current = false
        writing.current = false
        setBusy(false)
      }
    }
  }, [enabled])

  useEffect(() => {
    setOff(false)
    setBusy(false)
    setFrame(null)
    setNotice("")
    setRefreshing(false)
    setOffset(0)
    void request(0)
    return () => { gate.current++; writing.current = false; reading.current = false }
  }, [request])
  usePhoneOpen(enabled && !off, () => {
    setInHand(false)
    if (writing.current) return
    // Supersede an in-flight poll from the hand renderer. Its snapshot may predate pickup.
    setRefreshing(true)
    void request(offset)
  }, () => setInHand(true))
  const settling = frame?.orders.some((o) => ["CHARGING", "PREPARED", "REFUNDING", "DELIVERING"].includes(o.state))
  usePollWhileVisible(() => void request(offset, undefined, true), frame?.drive?.remaining !== undefined ? 1000 : settling || frame?.drive?.wait.includes("ocupada") ? 2500 : 15000, enabled && !off)
  return { frame, offset, busy, notice, request, hidePending: inHand || refreshing }
}

export type Dealer = ReturnType<typeof useDealer>
