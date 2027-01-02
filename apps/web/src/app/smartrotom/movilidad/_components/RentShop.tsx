"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { modelName, RoadMap, type MapPin, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import { useMapLabels } from "@/app/smartrotom/garaje/_hooks/useMapLabels"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"
import type { Rental } from "../_hooks/useRental"
import { RENT_ROOM } from "../_utils/layout"
import { publishedBeside, type PublishedPlace } from "../_utils/published"
import { liveContract, rentalActions, rentalPoints, RENTALS, type RentalModel } from "../_utils/rental"
import { Line } from "./Card"
import { DispatchSaid } from "./DispatchSaid"
import { Notice } from "./Notice"
import { SidePhoto } from "./Photo"

const BOX = { width: 130, height: 52, scale: 0.26 }

/**
 * Hiring a scooter or a boat: the points on the map, the price the server holds for a minute and a half, and the
 * signature. Nothing is charged before «Alquilar aquí», which says the whole amount with the deposit.
 */
export function RentShop({ rental, plan, player, night, onRoute, onRented }: { rental: Rental; plan: Plan | null; player: PlanPoint | null; night: boolean; onRoute: (place: PublishedPlace) => void; onRented: () => void }) {
  const t = useTranslations("movil.rent")
  const tm = useTranslations("movil")
  const { money } = useDealerFormat()
  const distance = useDistance()
  const labels = useMapLabels()
  const [model, setModel] = React.useState<RentalModel>("vespiquen")
  const { frame, status, busy } = rental
  const points = rentalPoints(frame, model, player)
  const offer = frame?.offer?.price.model === model ? frame.offer : undefined
  const moves = rentalActions(frame)
  const sign = offer ? moves.find((a) => a.move === "sign") : undefined
  const land = model === "wailord" ? moves.find((a) => a.move === "land") : undefined
  const balance = frame?.balance
  const short = sign?.amount !== undefined && balance !== undefined && balance < sign.amount ? sign.amount - balance : 0

  // The shop only shows while nothing is on hire, so a contract that appears here has just been signed.
  const contract = liveContract(frame)
  const shopping = React.useRef(false)
  React.useEffect(() => {
    if (contract && shopping.current) onRented()
    shopping.current = frame !== null && !contract
  })

  if (status === "offline") return <Notice title={t("offlineTitle")} body={t("offlineBody")} />
  if (!frame) {
    return status === "lost" ? (
      <Notice title={t("lostTitle")} body={t("lost")}>
        <GpButton onClick={rental.refresh}>{t("check")}</GpButton>
      </Notice>
    ) : (
      <Notice busy title={t("loadingTitle")} body={t("loadingBody")} />
    )
  }
  if (contract) {
    return (
      <Notice title={t("alreadyTitle", { name: modelName(contract.price.model).name })} body={t("alreadyBody")}>
        <GpButton onClick={onRented}>{t("alreadyGo")}</GpButton>
      </Notice>
    )
  }

  const pins: MapPin[] = points.map((p) => ({ id: p.id, at: p, text: "A", tone: p.room === "taken" ? "bad" : p.room === "free" ? "free" : "neutral", active: p.id === offer?.bay, label: t("pointLabel", { name: p.name }) }))
  return (
    <div className="mb-rent">
      <RoadMap key={model} plan={plan} skin={night ? "gps-night" : "gps-day"} focus={points.length > 0 ? [...points.slice(0, 3), ...(player ? [player] : [])] : (plan?.places ?? [])} maxScale={0.85} insets={RENT_ROOM} pins={pins} player={player} labels={labels} formatDistance={distance} />
      <aside className="mb-list" aria-label={tm("get.rent")}>
        {RENTALS.length > 1 ? (
          <div className="mb-kinds">
            {RENTALS.map((key) => (
              <button key={key} type="button" aria-pressed={key === model} onClick={() => setModel(key)}>
                <span>
                  <SidePhoto model={key} box={BOX} />
                </span>
                {t(`kind.${key}`)}
              </button>
            ))}
          </div>
        ) : null}
        <DispatchSaid dispatch={rental} />
        <div className="mb-rows">
          <section className="mb-block">
            <h3>{modelName(model).name}</h3>
            {offer && sign ? (
              <>
                <p className="mb-price">
                  <b>{money(offer.price.fee)}</b>
                  <span>{t("halfHour")}</span>
                </p>
                <Line label={t("deposit")}>{money(offer.price.deposit)}</Line>
                <Line label={t("extra")}>{money(offer.price.extension)}</Line>
                <Line label={t("pickAt")}>{siteName(offer.bay)}</Line>
                <Line label={t("payNow")} strong>
                  {money(sign.amount ?? 0)}
                </Line>
                <p>{t("depositBack")}</p>
                <p>{t("farShort", { max: money(offer.price.maximum) })}</p>
              </>
            ) : (
              <p>{t("askBody")}</p>
            )}
          </section>
          <h3>{t("points")}</h3>
          {points.length === 0 ? <p className="mb-hint">{t("noPoints")}</p> : null}
          <ul className="mb-points">
            {points.map((p) => {
              const beside = publishedBeside(plan, p)
              const away = p.distance !== null ? t("away", { distance: distance(p.distance) }) : t("coords", { x: Math.round(p.x), z: Math.round(p.z) })
              return (
                <li key={p.id}>
                  <div>
                    <b>{p.name}</b>
                    <small>{p.room ? `${away} · ${t(`room.${p.room}`)}` : away}</small>
                  </div>
                  {beside ? (
                    <button type="button" className="mb-link" onClick={() => onRoute(beside)}>
                      {tm("takeMe")}
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
        <footer className="mb-foot">
          {sign ? (
            <GpButton wide loading={busy} disabled={short > 0} onClick={() => rental.send(sign.cmd)}>
              {t("sign", { amount: money(sign.amount ?? 0) })}
            </GpButton>
          ) : (
            <GpButton wide loading={busy} onClick={() => rental.send(`rent:quote:${model}`)}>
              {t("ask")}
            </GpButton>
          )}
          {land ? (
            <GpButton tone="outline" wide disabled={busy} onClick={() => rental.send(land.cmd)}>
              {t("move.land")}
            </GpButton>
          ) : null}
          {short > 0 ? <p role="status">{t("short", { amount: money(short) })}</p> : null}
        </footer>
      </aside>
    </div>
  )
}
