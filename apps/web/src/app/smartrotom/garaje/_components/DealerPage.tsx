"use client"

import { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Vehicle, RoadMap, modelName, type MapPin, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { findModel } from "@/components/smartrotom/vial/models"
import { setPendingRoadDestination } from "@/services/mcef/roads/pendingDestination"
import type { Dealer, DealerModel, Order } from "../_hooks/useDealer"
import { useMapLabels } from "../_hooks/useMapLabels"
import { useDistance } from "../_hooks/useDistance"
import { GjIcon } from "./ui"

const money = (value: number) => value.toLocaleString("es-ES") + " ₽"
const date = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
type Props = { dealer: Dealer; plan: Plan | null; player: PlanPoint | null; back?: () => void }

function Photo({ id, finish, label }: { id: string; finish: string; label: string }) {
  const name = id + (finish === "stock" ? "" : finish)
  return /^[a-z0-9_]+$/.test(name) ? (
    <Image unoptimized src={"/smartrotom/garaje/" + name + ".png"} width={512} height={512} alt={label} />
  ) : null
}

function Stage({ model, finish, order, index, back }: {
  model: DealerModel; finish: string; order?: Order; index: number; back: () => void
}) {
  const hasRender = finish === "stock" && !!findModel(model.model)
  const { make, name } = modelName(model.name)
  return (
    <div className="gd-stage">
      <div className="gj-stage">
        <div aria-hidden className="gj-wall">{order && <b>{String(index + 1).padStart(2, "0")}</b>}</div>
        <svg aria-hidden className="gj-floor" viewBox="0 0 1000 400" preserveAspectRatio="none">
          <path d="M150 0L-260 400H-215L170 0ZM850 0L1260 400H1215L830 0Z" />
        </svg>
        <button type="button" className="gj-to-list" onClick={back}><GjIcon name="back" />{order ? "Mis vehículos" : "Catálogo"}</button>
        <div className="gj-name"><p>{make}</p><h2>{name}</h2>{order && <strong>● {order.status}</strong>}</div>
        <div className="gd-car" data-render={hasRender || model.model === "luxon" || undefined}>
          {hasRender ? <Vehicle model={model.model} alt={model.name} reflection /> :
            model.model === "luxon" && /^_[a-z]+$/.test(finish) ?
              <Image src={"/smartrotom/garaje/luxon" + finish + "-tres.png"} width={1500} height={1000} alt={model.name} /> :
              <Photo id={model.model} finish={finish} label={model.name} />}
        </div>
      </div>
      <dl className="gj-facts">
        <div><dt>Tipo</dt><dd>{model.type}</dd></div>
        <div><dt>Plazas</dt><dd>{model.seats}</dd></div>
        <div><dt>Maletero</dt><dd>{model.cargo}</dd></div>
      </dl>
    </div>
  )
}

// Only a published destination can be handed to GPS. Keep the actual counter or sign visible as the final point.
function Directions({ plan, target, label }: { plan: Plan | null; target: PlanPoint; label: string }) {
  const router = useRouter()
  const distance = (p: PlanPoint) => Math.hypot(p.x - target.x, p.z - target.z)
  const near = plan?.places.slice().sort((a, b) => distance(a) - distance(b))[0]
  return (
    <div className="gd-route">
      <span>{label} · X {target.x} · Z {target.z}</span>
      {near && distance(near) <= 100 && (
        <button type="button" onClick={() => {
          setPendingRoadDestination({ kind: "place", label: near.name, x: near.x, z: near.z })
          router.push("/smartrotom/gps")
        }}>GPS · {near.name} ›</button>
      )}
    </div>
  )
}

function Pickup({ order, plan, player }: { order: Order; plan: Plan | null; player: PlanPoint | null }) {
  const labels = useMapLabels()
  const distance = useDistance()
  const pins: MapPin[] = order.sites.map((s) => ({
    id: s.site, at: { x: s.x, z: s.z }, text: "P", label: s.site, tone: "free", active: true,
  }))
  return (
    <section>
      <h3>Recógelo en un garaje</h3>
      <p>Pulsa su señal P y elige Recoger. No caduca.</p>
      {pins.length ? (
        <div className="gd-map">
          <RoadMap plan={plan} skin="garaje" focus={[...order.sites, ...(player ? [player] : [])]} maxScale={0.8}
            insets={{ top: 36, right: 32, bottom: 30, left: 32 }} pins={pins} player={player} labels={labels} formatDistance={distance} />
        </div>
      ) : <p>Aún no hay garajes compatibles.</p>}
      {order.sites.map((site) => <Directions key={site.site} plan={plan} target={site} label={site.site + " · " + distance(site.blocks)} />)}
    </section>
  )
}

function Receipt({ dealer, plan, player, order }: Props & { order: Order }) {
  const [confirm, setConfirm] = useState(false)
  const paid = (order.kind ?? "PURCHASE") === "PURCHASE" && order.state === "PAID"
  return (
    <>
      {paid && <Pickup order={order} plan={plan} player={player} />}
      <h3>{order.transaction !== "0" ? "Recibo " + order.transaction : order.status}</h3>
      {order.plate && <div>Matrícula <b className="gd-plate">{order.plate}</b></div>}
      <div>Operación <b>{order.kind === "PAINT" ? "Pintura" : order.kind === "REGISTRATION" ? "Matriculación" : "Compra"}</b></div>
      <div>Acabado <b>{order.previous && order.previous + " → "}{order.label}</b></div>
      <div>Importe <b>{money(order.amount)}</b></div>
      <div>Fecha <b>{date.format(order.created)}</b></div>
      {order.reversal !== "0" && <div>Devolución <b>{order.reversal}</b></div>}
      {paid && (confirm ? (
        <section>
          <p>¿Cancelar la compra de {order.name} y solicitar la devolución de {money(order.amount)}?</p>
          <button type="button" className="gd-cta" disabled={dealer.busy || !!dealer.notice} onClick={() => {
            setConfirm(false)
            void dealer.request(dealer.offset, order)
          }}>Sí, devolver el importe</button>
          <button type="button" className="gd-cta gd-outline" onClick={() => setConfirm(false)}>Conservar el pedido</button>
        </section>
      ) : (
        <button type="button" className="gd-cta gd-outline" disabled={dealer.busy || !!dealer.notice} onClick={() => setConfirm(true)}>
          {dealer.busy ? "Solicitando devolución…" : "Cancelar la compra"}
        </button>
      ))}
    </>
  )
}

export function DealerPage({ dealer, plan, player, back }: Props) {
  const [key, select] = useState("")
  const [paint, choose] = useState("stock")
  const [showMap, toggle] = useState(false)
  const { frame, offset, request } = dealer
  if (!frame) return null
  const order = back ? frame.orders.find((o) => o.ref === key) : undefined
  const model = frame.models.find((m) => m.model === (back ? order?.model : key))
  const target = frame.x !== undefined && frame.z !== undefined ? { x: frame.x, z: frame.z } : null
  if (!model) return (
    <main className="gd-list">
      <header>
        {back ? <button type="button" onClick={back}>‹ Mis vehículos</button> : <h2>Catálogo</h2>}
        <button type="button" disabled={dealer.busy} onClick={() => void request(offset)}>Actualizar</button>
      </header>
      {back ? <>
        <h2>Pedidos</h2>
        {frame.orders.map((o) => (
          <button type="button" key={o.ref} onClick={() => select(o.ref)}>
            <Photo id={o.model} finish={o.finish} label="" />
            <span><b>{o.name}</b>{o.plate ?? o.label} · {date.format(o.created)}</span><strong>{o.status} ›</strong>
          </button>
        ))}
        <footer>
          {offset > 0 && <button type="button" onClick={() => void request(offset - 12)}>‹ Anteriores</button>}
          {frame.more && <button type="button" onClick={() => void request(offset + 12)}>Siguientes ›</button>}
        </footer>
      </> : frame.models.map((m) => (
        <button type="button" key={m.model} onClick={() => { select(m.model); choose("stock"); toggle(false) }}>
          <Photo id={m.model} finish="stock" label="" />
          <span><b>{m.name}</b>{m.type} · {m.seats} {m.seats === 1 ? "plaza" : "plazas"}</span>
          <strong>{m.price > 0 ? money(m.price) : m.reason} ›</strong>
        </button>
      ))}
    </main>
  )
  const finish = order?.finish ?? (model.paint[paint] ? paint : Object.keys(model.paint)[0] ?? "stock")
  return (
    <main className="gd-detail" key={key}>
      <Stage model={model} finish={finish} order={order} index={order ? offset + frame.orders.indexOf(order) : 0} back={() => select("")} />
      <section className="gd-info">
        {order ? <Receipt dealer={dealer} order={order} plan={plan} player={player} /> : <>
          <div>Precio <strong>{model.price > 0 ? money(model.price) : "Sin precio"}</strong></div>
          <div>Tienes <b>{frame.balance < 0 ? "Sin conexión" : money(frame.balance)}</b></div>
          <div>Velocidad <b>{model.speed}</b></div>
          <h3>Acabado <span>{model.paint[finish]?.[0]}</span></h3>
          <section className="gd-colors">
            {Object.entries(model.paint).map(([id, [label]]) => (
              <button type="button" key={id} title={label} aria-pressed={id === finish} onClick={() => choose(id)}>
                <Photo id={model.model} finish={id} label={label} />
              </button>
            ))}
          </section>
          {target && <button type="button" className="gd-cta" aria-expanded={showMap} onClick={() => toggle(!showMap)}>
            {showMap ? "Ocultar ubicación" : "Ir al concesionario"}
          </button>}
          {target && showMap && <Directions plan={plan} target={target} label="Mostrador" />}
          <p>{model.reason || "Compra en el mostrador del concesionario."}</p>
          {frame.drive?.open && model.trial === true && (
            <p>{frame.drive.wait || "En el mostrador puedes probarlo gratis durante 3 minutos, a un máximo de 300 bloques."}</p>
          )}
        </>}
      </section>
    </main>
  )
}
