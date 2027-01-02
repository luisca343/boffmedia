"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { GarageModel } from "@/services/mcef/mcefApi"
import { modelName, type Plan } from "@/components/smartrotom/vial"
import type { Dealer } from "@/app/smartrotom/garaje/_hooks/useDealer"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import { publishedBeside, type PublishedPlace } from "../_utils/published"
import { CardName, CardTop, Facts } from "./Card"
import { MbIcon } from "./icons"
import { Notice } from "./Notice"
import { CardPhoto, FinishPhoto, SidePhoto } from "./Photo"

const BOX = { width: 240, height: 96, scale: 0.46 }

/** What the dealer sells, with its price and finishes. Buying is done at the counter, so the way there is the action. */
export function DealerShop({ dealer, catalog, plan, onRoute }: { dealer: Dealer; catalog: readonly GarageModel[]; plan: Plan | null; onRoute: (place: PublishedPlace) => void }) {
  const t = useTranslations("movil.dealer")
  const td = useTranslations("garaje.dealer")
  const tc = useTranslations("garaje.catalog")
  const tf = useTranslations("garaje.family")
  const { money } = useDealerFormat()
  const [chosen, setChosen] = React.useState<string | null>(null)
  const [paint, setPaint] = React.useState("stock")
  const { frame } = dealer

  // A server without a dealer still publishes its models: they are shown, without a price.
  const models = frame
    ? frame.models.map((m) => ({ id: m.model, name: m.name, type: m.type, seats: m.seats, price: m.price > 0 ? money(m.price) : m.reason || td("noPrice"), sold: m }))
    : catalog.map((m) => ({ id: m.id, name: m.name, type: tf(m.family), seats: m.seats, price: m.available ? "" : tc("planned"), sold: null }))
  if (models.length === 0) return <Notice title={t("noneTitle")} body={t("noneBody")} />

  const model = models.find((m) => m.id === chosen) ?? models[0]
  const { make, name } = modelName(model.name)
  const finishes = Object.entries(model.sold?.paint ?? {})
  const finish = model.sold?.paint[paint] ? paint : (finishes[0]?.[0] ?? "stock")
  const counter = frame?.x !== undefined && frame.z !== undefined ? { x: frame.x, z: frame.z } : null
  const beside = counter ? publishedBeside(plan, counter) : null
  const drive = frame?.drive
  return (
    <div className="mb-two" data-open={chosen !== null || undefined}>
      <div className="mb-show">
        {models.map((m) => (
          <button
            key={m.id}
            type="button"
            className="mb-model"
            aria-pressed={m === model}
            onClick={() => {
              setChosen(m.id)
              setPaint("stock")
            }}
          >
            <span className="mb-model-art">
              <SidePhoto model={m.id} box={BOX} />
            </span>
            <b>{m.name}</b>
            <span className="mb-model-line">
              <span>{td("seatCount", { count: m.seats })}</span>
              <strong>{m.price}</strong>
            </span>
          </button>
        ))}
      </div>
      <aside className="mb-card" aria-label={model.name}>
        <CardTop back={t("back")} onBack={() => setChosen(null)}>
          <CardPhoto key={`${model.id}:${finish}`} model={model.id} name={model.name} finish={finish} />
        </CardTop>
        <div className="mb-body">
          <CardName make={make} name={name} />
          {model.price ? (
            <p className="mb-price">
              <b>{model.price}</b>
            </p>
          ) : null}
          <Facts
            facts={[
              { id: "seats", label: td("seats"), value: String(model.seats) },
              model.sold?.cargo ? { id: "cargo", label: td("trunk"), value: model.sold.cargo } : { id: "type", label: td("type"), value: model.type },
              model.sold?.speed ? { id: "speed", label: td("speed"), value: model.sold.speed } : null,
            ]}
          />
          {finishes.length > 1 ? (
            <section className="mb-block">
              <h3>
                {td("finish")} <span>{model.sold?.paint[finish]?.[0]}</span>
              </h3>
              <div className="mb-finishes">
                {finishes.map(([id, [label]]) => (
                  <button key={id} type="button" title={label} aria-label={label} aria-pressed={id === finish} onClick={() => setPaint(id)}>
                    <FinishPhoto id={model.id} finish={id} />
                  </button>
                ))}
              </div>
            </section>
          ) : null}
          <section className="mb-block">
            <h3>{t("counterTitle")}</h3>
            <p>{model.sold?.reason || (model.sold?.trial && drive?.open ? t("counterTrial") : t("counterBody"))}</p>
            {model.sold?.trial && drive?.open && drive.wait ? <p role="status">{drive.wait}</p> : null}
          </section>
        </div>
        {counter ? (
          <footer className="mb-foot">
            {beside ? (
              <GpButton wide onClick={() => onRoute(beside)}>
                <MbIcon name="go" solid />
                {t("take")}
              </GpButton>
            ) : null}
            <p>{t("counterAt", { x: counter.x, z: counter.z })}</p>
          </footer>
        ) : null}
      </aside>
    </div>
  )
}
