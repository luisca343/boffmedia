"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { modelName } from "@/components/smartrotom/vial"
import type { FleetEntry } from "@/app/smartrotom/garaje/_types/fleet"
import { PLAYER_NAME } from "@/app/smartrotom/garaje/_utils/service"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import type { Listing, Market } from "../_hooks/useMarket"
import { bayName } from "../_utils/market"
import { CardHeading, CardName, CardTop, Facts, Line } from "./Card"
import { MarketSaid } from "./MarketSaid"
import { Notice } from "./Notice"
import { CardPhoto, SidePhoto } from "./Photo"
import { VehicleState } from "./VehicleState"

const BOX = { width: 150, height: 62, scale: 0.28 }

/** The player signs the sale to a name, for a bay close to both. The server holds the signature for a minute. */
function SignForm({ listing, market }: { listing: Listing; market: Market }) {
  const t = useTranslations("movil.used")
  const id = React.useId()
  const [buyer, setBuyer] = React.useState("")
  const [bay, setBay] = React.useState("")
  const bays = market.board?.bays ?? []
  return (
    <form
      className="mb-block"
      onSubmit={(e) => {
        e.preventDefault()
        market.send("marketSign", { ticket: listing.ticket, value: bay, name: buyer })
      }}
    >
      <h3>{t("signTitle")}</h3>
      <p>{t("signBody")}</p>
      <label htmlFor={`${id}-who`}>{t("buyer")}</label>
      <input id={`${id}-who`} className="gj-input" value={buyer} maxLength={16} autoComplete="off" spellCheck={false} disabled={market.busy} onChange={(e) => setBuyer(e.target.value.trim())} />
      <label htmlFor={`${id}-bay`}>{t("bay")}</label>
      <select id={`${id}-bay`} className="gj-input" value={bay} disabled={market.busy || bays.length === 0} onChange={(e) => setBay(e.target.value)}>
        <option value="">{bays.length > 0 ? t("chooseBay") : t("noBays")}</option>
        {bays.map((b) => (
          <option key={b} value={b}>
            {bayName(b)}
          </option>
        ))}
      </select>
      <GpButton type="submit" wide loading={market.busy} disabled={!PLAYER_NAME.test(buyer) || !bay}>
        {t("sign")}
      </GpButton>
    </form>
  )
}

/** The player's own vehicles, to choose which one to sell. Only a stored one can go on sale. */
function SellPicker({ fleet, onPick, onBack }: { fleet: readonly FleetEntry[]; onPick: (key: string) => void; onBack: () => void }) {
  const t = useTranslations("movil.used")
  const own = fleet.filter((e) => e.owned && e.code)
  const ready = own.filter((e) => e.state === "stored")
  return (
    <div className="mb-picker">
      <CardHeading title={t("pickTitle")} subject={t("pickBody")} back={t("pickBack")} onBack={onBack} />
      <div className="mb-body">
        {own.length === 0 ? <p className="mb-block">{t("pickNone")}</p> : null}
        {[...ready, ...own.filter((e) => e.state !== "stored")].map((e) => (
          <button key={e.key} type="button" className="mb-ad" data-short onClick={() => onPick(e.key)}>
            <span className="mb-ad-art">
              <SidePhoto model={e.model} box={BOX} />
            </span>
            <span>
              <b>{e.model}</b>
              <VehicleState entry={e} towed={false} />
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** What other players sell, the player's own adverts and the signature of a sale, which is made in person. */
export function UsedShop({ market, fleet, selling, onSelling, onSell, finishName }: { market: Market; fleet: readonly FleetEntry[]; selling: boolean; onSelling: (open: boolean) => void; onSell: (key: string) => void; finishName: (finish: string) => string }) {
  const t = useTranslations("movil.used")
  const { money } = useDealerFormat()
  const distance = useDistance()
  const [chosen, setChosen] = React.useState<string | null>(null)
  const { board } = market

  if (selling) return <SellPicker fleet={fleet} onPick={onSell} onBack={() => onSelling(false)} />
  if (!board || board.cards.length === 0) {
    return (
      <>
        <MarketSaid market={market} />
        {board ? <Notice title={t("noneTitle")} body={t("noneBody")} /> : <Notice title={t("closedTitle")} body={t("closedBody")} />}
      </>
    )
  }

  const cards = board.cards
  // A sale signed to the player has a minute to be paid: it comes first and opens by itself.
  const urgent = cards.find((c) => c.buyer && c.state === "SIGNED")
  const card = cards.find((c) => c.ticket === chosen) ?? urgent ?? cards[0]
  const { make, name } = modelName(card.model)
  const settling = card.state === "PENDING" || card.state === "PAID"
  const damage = (c: Listing) => (c.damage === undefined ? null : c.damage > 0 ? String(Math.ceil(c.damage)) : t("noDamage"))
  const whose = (c: Listing) => (c.seller ? t("yours") : c.buyer ? t("forYou") : "")
  return (
    <div className="mb-two" data-open={chosen !== null || urgent !== undefined || undefined}>
      <div className="mb-ads">
        {[...cards].sort((a, b) => Number(b.buyer) - Number(a.buyer)).map((c) => (
          <button key={c.ticket} type="button" className="mb-ad" aria-pressed={c === card} onClick={() => setChosen(c.ticket)}>
            <span className="mb-ad-art">
              <SidePhoto model={c.model} box={BOX} />
            </span>
            <span>
              <b>{c.model}</b>
              <small>{whose(c)}</small>
            </span>
            <span>
              {c.distance !== undefined ? <small>{t("driven", { distance: distance(c.distance * 1000) })}</small> : null}
              {damage(c) !== null ? <small>{t("damageLine", { damage: damage(c) ?? "" })}</small> : null}
            </span>
            <span className="mb-sum">{money(c.price)}</span>
          </button>
        ))}
      </div>
      <aside className="mb-card" aria-label={card.model}>
        <CardTop back={t("back")} onBack={() => setChosen(null)}>
          <CardPhoto model={card.model} name={card.model} />
        </CardTop>
        <div className="mb-body">
          <CardName make={make} name={name} />
          <p className="mb-price">
            <b>{money(card.price)}</b>
            {whose(card) ? <span>{whose(card)}</span> : null}
          </p>
          <MarketSaid market={market} />
          <Facts facts={[card.distance !== undefined ? { id: "driven", label: t("distance"), value: distance(card.distance * 1000) } : null, damage(card) !== null ? { id: "damage", label: t("damage"), value: damage(card) ?? "" } : null, card.finish ? { id: "finish", label: t("finish"), value: finishName(card.finish) } : null]} />
          {settling ? (
            <section className="mb-block">
              <h3 role="status">{card.state === "PENDING" ? t("pending") : t("paid")}</h3>
            </section>
          ) : card.seller ? (
            <>
              <section className="mb-block">
                <Line label={t("fee")}>{money(card.fee)}</Line>
                <Line label={t("net")} strong>
                  {money(card.net)}
                </Line>
              </section>
              {card.state === "LISTED" ? (
                <SignForm key={card.ticket} listing={card} market={market} />
              ) : (
                <section className="mb-block">
                  <h3>{t("signedTitle")}</h3>
                  <p>{t("signedBody", { bay: bayName(card.bay), seconds: Math.ceil(card.remaining / 1000) })}</p>
                </section>
              )}
            </>
          ) : card.buyer ? (
            <section className="mb-block">
              <h3>{t("payTitle")}</h3>
              <p>{t("payBody", { bay: bayName(card.bay), seconds: Math.ceil(card.remaining / 1000) })}</p>
            </section>
          ) : (
            <section className="mb-block">
              <h3>{t("inPerson")}</h3>
              <ol className="mb-steps">
                <li>{t("step1")}</li>
                <li>{t("step2")}</li>
                <li>{t("step3")}</li>
              </ol>
            </section>
          )}
        </div>
        {!settling && (card.seller || card.buyer) ? (
          <footer className="mb-foot">
            {card.buyer ? (
              <GpButton wide loading={market.busy} onClick={() => market.send("marketConfirm", { ticket: card.ticket })}>
                {t("pay", { amount: money(card.price) })}
              </GpButton>
            ) : null}
            <GpButton tone="outline" wide disabled={market.busy} onClick={() => market.send("marketCancel", { ticket: card.ticket })}>
              {card.buyer ? t("refuse") : card.state === "SIGNED" ? t("unsign") : t("withdraw")}
            </GpButton>
          </footer>
        ) : !settling ? (
          <footer className="mb-foot">
            <p>{t("whenSigned")}</p>
          </footer>
        ) : null}
      </aside>
    </div>
  )
}
