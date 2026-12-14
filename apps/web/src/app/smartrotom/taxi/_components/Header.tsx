"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { BONO_BOXES, type LampModel } from "../_utils/ticket"
import { Icon } from "./Icon"

export type Screen = "viajar" | "viajes"

interface HeaderProps {
  lamp: LampModel
  /** The player's balance, or null when there is no StarBank account to read. */
  balanceText: string | null
  /** The Bonotaxi chip: boxes sealed (0 to 9), or the free ride waiting. Null while it is unread. */
  bono: { sealed: number; freeNext: boolean } | null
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
export function Header({ lamp, balanceText, bono, screen, onScreen, tripsDisabled }: HeaderProps) {
  const t = useTranslations("taxi.header")
  const tl = useTranslations("taxi.lamp")
  const tn = useTranslations("taxi.nav")
  const tb = useTranslations("taxi.bono")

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
            className={cn(
              "tx-lamp",
              lamp.kind === "free" && "tx-lamp-libre",
              lamp.kind === "stale" && "tx-lamp-aviso",
              lamp.kind === "busy" && "tx-lamp-ocupado",
            )}
            role="status"
            aria-label={tl("aria", { state: tl(`${lamp.kind}.label`), detail: tl(lamp.sub, { n: lamp.minutes ?? 0 }) })}
          >
            <i className="tx-lamp-dot" />
            <b>{tl(`${lamp.kind}.label`)}</b>
            <span className="tx-lamp-sub">{tl(lamp.sub, { n: lamp.minutes ?? 0 })}</span>
          </span>
          {bono ? (
            <button
              type="button"
              className="tx-bono-chip"
              disabled={tripsDisabled}
              onClick={() => onScreen("viajes")}
              aria-label={bono.freeNext ? tb("chipAriaFree") : tb("chipAria", { n: bono.sealed })}
            >
              <span className="tx-bono-chip-l">{tb("chipLabel")}</span>
              <b>{bono.freeNext ? tb("chipFree") : `${bono.sealed}/${BONO_BOXES}`}</b>
            </button>
          ) : null}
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
