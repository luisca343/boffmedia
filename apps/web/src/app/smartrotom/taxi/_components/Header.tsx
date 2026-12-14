"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "./Icon"

export type Lamp = "free" | "busy" | "out"
export type Screen = "viajar" | "viajes"

interface HeaderProps {
  lamp: Lamp
  /** The player's balance, or null when there is no StarBank account to read. */
  balanceText: string | null
  /** Which of the two screens is showing. No URL change: they are two views of one page. */
  screen: Screen
  onScreen: (next: Screen) => void
  /** A trip is under way: leaving would hide the one thing the player is waiting for. */
  tripsDisabled: boolean
}

/**
 * The counter's header: the TAXI plate, the two plates that switch between Viajar and Mis
 * viajes, the taxi lamp (is there service, and for whom) and the balance, which is also the
 * way into Starbank. The checker band under it is decoration.
 */
export function Header({ lamp, balanceText, screen, onScreen, tripsDisabled }: HeaderProps) {
  const t = useTranslations("taxi.header")
  const tl = useTranslations("taxi.lamp")
  const tn = useTranslations("taxi.nav")

  return (
    <>
      <header className="tx-top">
        <div className="tx-brand">
          <h1 className="tx-brand-sign">{t("title")}</h1>
        </div>
        <nav className="tx-nav" aria-label={tn("aria")}>
          <button
            type="button"
            className={cn("tx-nav-b", screen === "viajar" && "tx-on")}
            aria-pressed={screen === "viajar"}
            onClick={() => onScreen("viajar")}
          >
            {tn("travel")}
          </button>
          <button
            type="button"
            className={cn("tx-nav-b", screen === "viajes" && "tx-on")}
            aria-pressed={screen === "viajes"}
            disabled={tripsDisabled}
            onClick={() => onScreen("viajes")}
          >
            {tn("trips")}
          </button>
        </nav>
        <div className="tx-top-r">
          <span
            className={cn("tx-lamp", lamp === "free" && "tx-lamp-libre", lamp === "busy" && "tx-lamp-ocupado")}
            role="status"
            aria-label={tl("aria", { state: tl(`${lamp}.label`), detail: tl(`${lamp}.sub`) })}
          >
            <i className="tx-lamp-dot" />
            <b>{tl(`${lamp}.label`)}</b>
            <span className="tx-lamp-sub">{tl(`${lamp}.sub`)}</span>
          </span>
          <Link
            className="tx-saldo"
            href="/smartrotom/starbank"
            aria-label={balanceText ? t("balanceAria", { amount: balanceText }) : t("balanceNoneAria")}
          >
            <span className="tx-saldo-l">{t("balance")}</span>
            <b className="tx-saldo-n">{balanceText ?? "— ¥"}</b>
            <Icon name="ext" size={14} />
          </Link>
        </div>
      </header>
      <div className="tx-checker" aria-hidden="true" />
    </>
  )
}
