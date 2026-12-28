"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { modelName, Vehicle } from "@/components/smartrotom/vial"

/** The vehicles the player has driven on this server. Private, and no proof of anything. */
export function HistoryPage({ history }: { history: readonly string[] }) {
  const t = useTranslations("garaje.history")
  return (
    <main className="gj-page">
      <header className="gj-page-top">
        <h2>{t("title")}</h2>
        <p>{t("lead")}</p>
      </header>
      {history.length === 0 ? <p className="gj-lead">{t("empty")}</p> : null}
      <ul className="gj-history">
        {history.map((model, i) => {
          const { make, name } = modelName(model)
          return (
            <li key={`${model}-${i}`}>
              <div>
                <Vehicle model={model} />
              </div>
              <small>{make || "\u00a0"}</small>
              <b>{name}</b>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
