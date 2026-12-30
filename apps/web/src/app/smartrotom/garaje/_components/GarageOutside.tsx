"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { Vehicle } from "@/components/smartrotom/vial"

/** The car on show. It stands for the garage, not for a vehicle of the player: those are only known in the game. */
const SHOWN = "luxon"

/** The garage in a browser: a car in its bay and the way into the game, where the vehicles are. */
export function GarageOutside() {
  const t = useTranslations("garaje.outside")
  const way = useTranslations("smartrotom.minecraft")
  const steps = [way("join"), way("openRotom"), t("open")]
  return (
    <div className="gj-root">
      <main className="gj-out">
        <section className="gj-out-text">
          <h1>{t("title")}</h1>
          <p>{t("body")}</p>
          <ol aria-label={way("steps")}>
            {steps.map((step, i) => (
              <li key={step}>
                <b aria-hidden>{i + 1}</b>
                {step}
              </li>
            ))}
          </ol>
          <Link href="/smartrotom" data-tone="accent" className="gj-btn gj-btn-wide">{way("home")}</Link>
        </section>
        <div aria-hidden className="gj-main">
          <div className="gj-stage" data-model={SHOWN}>
            <div className="gj-wall" />
            <svg className="gj-floor" viewBox="0 0 1000 400" preserveAspectRatio="none">
              <path d="M150 0L-260 400H-215L170 0ZM850 0L1260 400H1215L830 0Z" />
            </svg>
            <div className="gj-car">
              <Vehicle model={SHOWN} reflection />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
