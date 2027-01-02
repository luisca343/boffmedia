"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { modelName } from "@/components/smartrotom/vial"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import type { FleetEntry } from "@/app/smartrotom/garaje/_types/fleet"
import { groupFleet } from "@/app/smartrotom/garaje/_utils/fleet"
import type { ServiceLoan } from "../_hooks/useMarket"
import { loanKey, RENTAL_KEY } from "../_utils/fleetKeys"
import type { Contract } from "../_utils/rental"
import { MbIcon, MbState } from "./icons"
import { SidePhoto } from "./Photo"
import { RentalState } from "./RentalState"
import { LOAN_LOOK, loanModel } from "./serviceLoan"
import { VehicleState } from "./VehicleState"

const BOX = { width: 96, height: 42, scale: 0.17 }

function Row({ active, model, name, state, far, flag, onSelect }: { active: boolean; model: string; name: string; state: React.ReactNode; far?: string; flag?: string; onSelect: () => void }) {
  return (
    <button type="button" className="mb-row" aria-current={active || undefined} onClick={onSelect}>
      <span className="mb-row-art">
        <SidePhoto model={model} box={BOX} />
      </span>
      <span className="mb-row-text">
        <b>{name}</b>
        {state}
      </span>
      <span className="mb-far">
        {far}
        {flag ? (
          <>
            <MbIcon name="flag" solid />
            <span className="sr-only">{flag}</span>
          </>
        ) : null}
      </span>
    </button>
  )
}

/** Everything the player can drive now, under where it is: the rental, their own, what others lent and service loans. */
export function FleetList({
  fleet,
  contract,
  now,
  loans,
  activeCode,
  selectedKey,
  waiting,
  truncated,
  onSelect,
  onRecords,
}: {
  fleet: readonly FleetEntry[]
  contract: Contract | null
  now: number
  loans: readonly ServiceLoan[]
  /** The chassis the tow truck is on its way for. */
  activeCode?: string
  selectedKey: string | null
  /** A purchase still to be picked up. */
  waiting: { ref: string; name: string } | null
  truncated: boolean
  onSelect: (key: string) => void
  onRecords: (order?: string) => void
}) {
  const t = useTranslations("movil")
  const tg = useTranslations("garaje.list")
  const ts = useTranslations("movil.service")
  const distance = useDistance()
  const id = React.useId()
  const [markedOnly, setMarkedOnly] = React.useState(false)
  const marks = fleet.some((e) => e.vehicle?.marked)
  const only = markedOnly && marks
  const shown = only ? fleet.filter((e) => e.vehicle?.marked) : fleet
  return (
    <aside className="mb-list" aria-label={t("vehicles.title")}>
      <div className="mb-list-top">
        <h2>{t("vehicles.title")}</h2>
        {marks ? (
          <button type="button" className="mb-filter" aria-pressed={only} onClick={() => setMarkedOnly(!only)}>
            <MbIcon name="flag" solid={only} />
            {tg("marked")}
          </button>
        ) : null}
      </div>
      <div className="mb-rows">
        {waiting ? (
          <button type="button" className="mb-wait" onClick={() => onRecords(waiting.ref)}>
            <MbIcon name="parking" />
            <span>
              <b>{t("vehicles.pickup", { name: waiting.name })}</b>
              <small>{t("vehicles.pickupHint")}</small>
            </span>
            <MbIcon name="next" />
          </button>
        ) : null}
        {contract && !only ? (
          <section aria-labelledby={`${id}-rent`}>
            <h3 id={`${id}-rent`}>{t("vehicles.rented")}</h3>
            <Row active={selectedKey === RENTAL_KEY} model={contract.price.model} name={modelName(contract.price.model).short} state={<RentalState contract={contract} now={now} />} onSelect={() => onSelect(RENTAL_KEY)} />
          </section>
        ) : null}
        {groupFleet(shown).map(({ group, entries }) => (
          <section key={group} aria-labelledby={`${id}-${group}`}>
            <h3 id={`${id}-${group}`}>{tg(`group.${group}`)}</h3>
            {entries.map((e) => (
              <Row
                key={e.key}
                active={e.key === selectedKey}
                model={e.model}
                name={modelName(e.model).short}
                state={<VehicleState entry={e} towed={activeCode !== undefined && e.code === activeCode} />}
                far={e.vehicle ? distance(e.vehicle.distance) : undefined}
                flag={e.vehicle?.marked ? tg("isMarked") : undefined}
                onSelect={() => onSelect(e.key)}
              />
            ))}
          </section>
        ))}
        {loans.length > 0 && !only ? (
          <section aria-labelledby={`${id}-service`}>
            <h3 id={`${id}-service`}>{ts("group")}</h3>
            {loans.map((l) => {
              const look = LOAN_LOOK[l.state] ?? LOAN_LOOK.ACCEPTED
              return (
                <Row
                  key={l.ticket}
                  active={selectedKey === loanKey(l.ticket)}
                  model={loanModel(l)}
                  name={modelName(loanModel(l)).short}
                  state={
                    <MbState icon={look.icon} tone={look.tone}>
                      {ts(`state.${look.text}`)}
                    </MbState>
                  }
                  onSelect={() => onSelect(loanKey(l.ticket))}
                />
              )
            })}
          </section>
        ) : null}
        {truncated ? <p className="mb-hint">{tg("truncated", { count: fleet.length })}</p> : null}
      </div>
      <button type="button" className="mb-list-link" onClick={() => onRecords()}>
        <MbIcon name="receipt" />
        <span>{t("records.title")}</span>
        <MbIcon name="next" />
      </button>
    </aside>
  )
}
