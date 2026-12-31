"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { TERRAIN } from "@/components/smartrotom/vial/terrain"
import { useNight } from "../_hooks/useNight"
import { GpIcon } from "./ui"

/**
 * The GPS in a browser: the bare relief of Teras under a road sign that says where the navigation is, with the way in
 * hanging below it. The position, the network and the trip all come from the game, so the map has no roads or pins.
 */
export function GpsOutside() {
  const t = useTranslations("gps.outside")
  const way = useTranslations("smartrotom.minecraft")
  const [night] = useNight()
  const steps = [way("join"), way("openRotom"), t("open")]
  return (
    <main className="gp-root" data-theme={night ? "night" : "day"}>
      {/* The relief is one picture already sized for the map: next/image would only add a wrapper to fight. */}
      <img src={TERRAIN[night ? "gps-night" : "gps-day"][0].image.src} alt="" draggable={false} className="gp-out-land" />
      <div className="gp-out">
        <div className="gp-out-post">
          <header className="gp-out-sign">
            <GpIcon name="start" solid />
            <div>
              <h1>{t("title")}</h1>
              <p>{t("body")}</p>
            </div>
          </header>
          <section className="gp-out-way">
            <ol aria-label={way("steps")}>
              {steps.map((step, i) => (
                <li key={step}>
                  <span aria-hidden className="gp-row-sign">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <Link href="/smartrotom" data-tone="outline" className="gp-btn gp-btn-wide">{way("home")}</Link>
          </section>
        </div>
      </div>
    </main>
  )
}
