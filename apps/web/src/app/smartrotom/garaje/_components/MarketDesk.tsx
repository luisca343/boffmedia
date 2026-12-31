"use client"

import { useState } from "react"
import { mcefQuery } from "@/services/mcef/mcefHelper"
import { GjButton } from "./ui"

type Card = {
  ticket: string; model: string; price: number; fee: number; net: number
  state: string; seller: boolean; buyer: boolean; finish: string
  distance?: number; damage?: number; bay: string; remaining: number
}
type Board = {
  quote?: number; proposal?: string; buyback: boolean; sales: boolean; fleet: boolean
  claim?: "PENDING" | "WAITING" | "COLLECTED"; frozen?: boolean; paymentPending?: boolean
  custody?: string; place?: string; cost?: number; rate?: string
  loans: { ticket: string; label: string; state: string; manager: boolean; service: string }[]
  enabled: boolean; ok: boolean; cards: Card[]; bays: string[] }

export function MarketDesk({ vehicle, label, refresh }: { vehicle?: string; label?: string; refresh: () => void }) {
  const [board, setBoard] = useState<Board>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [price, setPrice] = useState("")
  const [driver, setDriver] = useState("")
  const [fleetBay, setFleetBay] = useState("")
  const [buyer, setBuyer] = useState("")
  const [bay, setBay] = useState("")
  const field = "min-h-10 min-w-0 w-full rounded border border-stone-500 bg-white px-2 text-stone-900 placeholder:text-stone-600"
  const amount = Number(price)
  const valid = /^[1-9][0-9]*$/.test(price) && Number.isSafeInteger(amount)
  async function send(action = "market", ticket?: string, value?: string, name?: string) {
    if (busy) return
    setBusy(true)
    try {
      const result = await mcefQuery<Board>("ROAD_SERVICE", {action, ticket, value, name, ref: vehicle})
      if (result.error || !result.data) throw new Error()
      const data = result.data
      setBoard(data)
      setNotice(!data.enabled ? "Mercado cerrado." : !data.ok ? "Operación rechazada. Revisa la ficha, la plaza y la distancia."
        : data.claim === "WAITING" ? "No hay plaza libre. Vuelve a intentarlo en un recinto compatible."
        : data.claim === "COLLECTED" ? "Vehículo entregado." : "")
      if (data.ok && action !== "market") refresh()
    } catch {
      setBoard(undefined)
      setNotice("Respuesta pendiente. Actualiza antes de volver a firmar.")
    } finally { setBusy(false) }
  }
  const available = !board?.custody || board.custody === "WARNING"
  return <details className="gj-banner" style={{ maxHeight: "55%", overflow: "auto", flexShrink: 0, display: "block" }}
    onToggle={e => { if(e.currentTarget.open) void send() }}>
    <summary className="cursor-pointer font-bold">Mercado de vehículos</summary>
    <div className="grid gap-3 py-3">
      <GjButton tone="outline" disabled={busy} onClick={() => void send()}>Actualizar</GjButton>
      <p role="status">{notice}</p>
      {board?.enabled && board.custody && <section className="grid gap-2">
        <strong>{board.custody === "WARNING" ? "Aviso de retirada" : "Depósito municipal"} {board.place && "· " + board.place}</strong>
        <p>{board.rate}</p>
        {board.paymentPending ? <p role="status">Comprobando el pago. Actualiza para consultar el recibo.</p> :
          board.frozen && board.custody === "STORED" ? <p>Importe congelado durante la espera. Aún no se ha cobrado.</p> : null}
        {!board.paymentPending && (board.custody === "STORED" || board.custody === "PAID") &&
          <GjButton disabled={busy} onClick={() => void send("marketClaim",undefined,String(board.cost))}>
            {board.custody === "PAID" ? "Recoger sin otro cargo" : "Pagar y reservar · " + board.cost + " ₽"}
          </GjButton>}
      </section>}
      {board?.enabled && available && board.buyback && vehicle && <div className="grid gap-2">
        {board.proposal ? <>
          <p>Recibirás {board.quote} ₽. La retirada de {label} será definitiva.</p>
          <GjButton disabled={busy} onClick={() => void send("marketRetire",board.proposal)}>Aceptar recompra definitiva</GjButton>
        </> : <GjButton disabled={busy} tone="outline" onClick={() => void send("marketQuote")}>Consultar recompra</GjButton>}
      </div>}
      {board?.enabled && available && board.fleet && <div className="grid gap-2">
        <input className={field} aria-label="Conductor de servicio" placeholder="Conductor" value={driver} onChange={e => setDriver(e.target.value)} />
        <GjButton disabled={busy || !driver} onClick={() => void send("marketInvite",undefined,undefined,driver)}>Invitar a conducir y devolver</GjButton>
      </div>}
      {board?.enabled && board.loans.map(l => <article key={l.ticket} className="grid gap-2">
        <strong>{l.label} · {l.service === "BUS" ? "Autobús" : "Grúa"}</strong>
        <p>{l.state === "RETURN_ONLY" ? "Solo devolución" : l.state === "OUT" ? "En servicio" : l.state === "INVITED" ? "Invitación" : "Préstamo aceptado"}</p>
        {l.manager ? <GjButton disabled={busy} onClick={() => void send("marketFleet",l.ticket,undefined,"revoke")}>Revocar</GjButton> :
          l.state === "INVITED" ? <GjButton disabled={busy} onClick={() => void send("marketFleet",l.ticket,undefined,"accept")}>Aceptar invitación</GjButton> :
          <><select className={field} aria-label="Plaza de flota" value={fleetBay} onChange={e=>setFleetBay(e.target.value)}>
            <option value="">Elige una plaza cercana</option>
            {board.bays.map(b=><option key={b} value={b}>{b}</option>)}
          </select>
          <GjButton disabled={busy||!fleetBay} onClick={() => void send("marketFleet",l.ticket,fleetBay,l.state==="ACCEPTED"?"take":"return")}>
            {l.state==="ACCEPTED"?"Sacar":"Devolver"}
          </GjButton></>}
      </article>)}
      {board?.enabled && available && board.sales && vehicle && <fieldset className="grid gap-2" disabled={busy}>
        <legend>Vender {label} · Guardado y vacío</legend>
        <input className={field} aria-label="Precio bruto" inputMode="numeric" placeholder="Precio en ₽" value={price} onChange={e => setPrice(e.target.value)} />
        {valid && <p>Comisión {Math.floor(amount/20)} ₽ · Recibirás {amount-Math.floor(amount/20)} ₽</p>}
        <GjButton disabled={!valid || busy} onClick={() => void send("marketList", undefined, price)}>Publicar anuncio</GjButton>
      </fieldset>}
      {board?.enabled && board.cards.map(c => <article key={c.ticket} className="grid gap-2 border-t pt-2">
        <strong>{c.model} · {c.price} ₽</strong>
        <p>Comisión {c.fee} ₽ · Neto {c.net} ₽</p>
        {c.state === "PENDING" || c.state === "PAID" ? <p>{c.state === "PENDING" ? "Comprobando pago" : "Pago confirmado. Preparando entrega."}</p> : <>
          <p>Acabado {c.finish || "desconocido"} · Odómetro {c.distance ?? "desconocido"} · Daño {c.damage ?? "desconocido"} · Sin carga</p>
          {c.seller && c.state === "LISTED" && <>
            <input className={field} aria-label="Comprador" placeholder="Jugador cercano" value={buyer} onChange={e => setBuyer(e.target.value)} />
            <select className={field} aria-label="Plaza de entrega" value={bay} onChange={e => setBay(e.target.value)}>
              <option value="">Elige una plaza</option>
              {board.bays.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
            <GjButton disabled={busy || !buyer || !bay} onClick={() => void send("marketSign",c.ticket,bay,buyer)}>Firmar venta a {buyer}</GjButton>
          </>}
          {c.state === "SIGNED" && <p>Entrega en {c.bay} · Al consultar quedaban {Math.ceil(c.remaining/1000)} s. Manteneos a menos de 10 bloques.</p>}
          {c.buyer && <GjButton disabled={busy} onClick={() => void send("marketConfirm",c.ticket)}>Firmar y pagar {c.price} ₽</GjButton>}
          {(c.buyer || c.seller) && <GjButton tone="outline" disabled={busy} onClick={() => void send("marketCancel",c.ticket)}>Cancelar</GjButton>}
        </>}
      </article>)}
    </div>
  </details>
}
