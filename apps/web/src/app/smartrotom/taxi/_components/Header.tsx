"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "./Icon"

export type Lamp = "free" | "busy" | "out"

interface HeaderProps {
  lamp: Lamp
  /** The player's balance, or null when there is no StarBank account to read. */
  balanceText: string | null
}

/**
 * The counter's header: the TAXI plate, the taxi lamp (is there service, and for whom) and
 * the balance, which is also the way into Starbank. The checker band under it is decoration.
 */
export function Header({ lamp, balanceText }: HeaderProps) {
  const t = useTranslations("taxi.header")
  const tl = useTranslations("taxi.lamp")

  return (
    <>
      <header className="tx-top">
        <div className="tx-brand">
          <h1 className="tx-brand-sign">{t("title")}</h1>
        </div>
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
