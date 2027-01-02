"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { SECTIONS, type Section } from "../_utils/place"
import { MbIcon } from "./icons"

const ICON = { go: "go", vehicles: "vehicle", get: "tag" } as const

/**
 * The bar of the app and the room under it. The bar leaves while the player drives: the sign of the trip takes its
 * place. On a phone the sections go down to the thumb. The balance is there only while the game has told it.
 */
export function MobilityFrame({
  section,
  onSection,
  balance,
  night,
  onNightChange,
  current,
  children,
}: {
  section: Section
  onSection: (section: Section) => void
  balance: number | null
  night: boolean
  onNightChange: (night: boolean) => void
  /** What is under way, at the foot of every section. */
  current?: React.ReactNode
  children: React.ReactNode
}) {
  const t = useTranslations("movil")
  const { money } = useDealerFormat()
  return (
    <div className="mb-root" data-theme={night ? "night" : "day"}>
      <div className="mb-frame">
      <header className="mb-top">
        <p className="mb-brand">{t("title")}</p>
        <nav className="mb-nav" aria-label={t("sections.label")}>
          {SECTIONS.map((key) => (
            <button key={key} type="button" aria-current={key === section ? "page" : undefined} onClick={() => onSection(key)}>
              <MbIcon name={ICON[key]} />
              <span>{t(`sections.${key}`)}</span>
            </button>
          ))}
        </nav>
        <p className="mb-balance">{balance !== null ? t.rich("balance", { amount: money(balance), b: (chunks) => <b>{chunks}</b> }) : null}</p>
        <button type="button" className="mb-theme" aria-label={night ? t("useDay") : t("useNight")} onClick={() => onNightChange(!night)}>
          <MbIcon name={night ? "day" : "night"} />
        </button>
      </header>
      <div className="mb-zone">{children}</div>
      {current}
      </div>
    </div>
  )
}
