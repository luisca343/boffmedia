"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { GarageModel } from "@/services/mcef/mcefApi"
import { modelName, Vehicle } from "@/components/smartrotom/vial"

/** Every side picture at the same share of its size: a scooter beside a bus looks like a scooter beside a bus. */
const SCALE = 0.415

/** The models of the pack, parked on one floor at one scale. */
export function CatalogPage({ catalog }: { catalog: readonly GarageModel[] }) {
  const t = useTranslations("garaje")
  return (
    <main className="gj-page">
      <header className="gj-page-top">
        <h2>{t("catalog.title")}</h2>
        <p>{t("catalog.lead")}</p>
      </header>
      <ul className="gj-floor-show">
        {catalog.map((model) => {
          const { make, name } = modelName(model.name)
          return (
            <li key={model.id}>
              <Vehicle model={model.name} view="side" scale={SCALE} />
              <div>
                <small>{make || "\u00a0"}</small>
                <b>{name}</b>
                <small>
                  {t(`family.${model.family}`)} · {t("facts.seats", { count: model.seats })}
                </small>
                {model.available ? null : <em>{t("catalog.planned")}</em>}
              </div>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
