"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { ServiceAction, ServiceFrame } from "@/services/mcef/mcefApi"
import { placeNear, type Plan } from "@/components/smartrotom/vial"
import { useDistance } from "../_hooks/useDistance"
import type { FleetEntry } from "../_types/fleet"
import { parkingSites, siteAction, splitBay, type ServiceBay } from "../_utils/service"
import { GjAsk, GjButton } from "./ui"

const STATUSES = ["free", "held", "full", "occupied", "blocked"] as const
type BayStatus = (typeof STATUSES)[number] | "unknown" | "parked"

function statusOf(bay: ServiceBay): BayStatus {
  if (bay.parked) return "parked"
  return (STATUSES as readonly string[]).includes(bay.status) ? (bay.status as BayStatus) : "unknown"
}

/**
 * The car parks for this kind of vehicle, nearest first, each with its bays painted as they are now. Storing and
 * taking out happen at a car park the player stands by; the bays are there to read, because the server picks one.
 */
export function ParkingPanel({ entry, frame, blocked, plan, onSend }: { entry: FleetEntry; frame: ServiceFrame; blocked: boolean; plan: Plan | null; onSend: (action: ServiceAction, value: string) => void }) {
  const t = useTranslations("garaje.parking")
  const td = useTranslations("garaje.desk")
  const distance = useDistance()
  const [asking, setAsking] = React.useState<{ action: "store" | "release"; site: string; name: string } | null>(null)
  const sites = parkingSites(frame.bays)
  const row = frame.vehicles.find((v) => v.ref === frame.ref)
  const editable = Boolean(row?.owner) && !frame.busy

  return (
    <>
      <div className="gj-panel-body">
        <p className="gj-lead">{entry.state === "stored" ? t("releaseLead") : t("storeLead")}</p>
        {sites.length === 0 ? <p className="gj-lead">{t("none")}</p> : null}
        {sites.map((site) => {
          const action = editable ? siteAction(site, row?.state ?? "") : null
          const place = placeNear(plan, site)
          return (
            <section key={site.site} className="gj-site" aria-label={site.name}>
              <header>
                <div>
                  <h3>{site.name}</h3>
                  <p>{place ? t("distanceNear", { distance: distance(site.blocks), place }) : t("distance", { distance: distance(site.blocks) })}</p>
                </div>
                <span>{t("free", { count: site.free })}</span>
              </header>
              <ul className="gj-bays">
                {site.bays.map((bay) => {
                  const status = statusOf(bay)
                  const { bay: letter } = splitBay(bay.id)
                  return (
                    <li key={bay.id} data-status={status}>
                      <b>
                        <span className="sr-only">{letter ? t("bay", { bay: letter }) : t("bayFallback")}</span>
                        <span aria-hidden>{letter || "P"}</span>
                      </b>
                      <small>{t(`status.${status}`)}</small>
                    </li>
                  )
                })}
              </ul>
              {action ? (
                <GjButton wide disabled={blocked || asking !== null} onClick={() => setAsking({ action, site: site.site, name: site.name })}>
                  {t(action)}
                </GjButton>
              ) : null}
            </section>
          )
        })}
      </div>
      {asking ? (
        <GjAsk
          question={asking.action === "store" ? t("askStore", { model: entry.model, site: asking.name }) : t("askRelease", { model: entry.model, site: asking.name })}
          confirm={t(asking.action)}
          back={td("back")}
          busy={blocked}
          onBack={() => setAsking(null)}
          onConfirm={() => {
            onSend(asking.action, asking.site)
            setAsking(null)
          }}
        />
      ) : null}
    </>
  )
}
