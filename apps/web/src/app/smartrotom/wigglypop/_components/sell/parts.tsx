"use client"

import Link from "next/link"
import { useRef, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { fmt } from "../../_utils/format"
import { MARKET_PATH, marketHref } from "../../_hooks/useMarketUrl"
import { Button, Icon } from "../ui"
import { buttonClasses } from "../ui/Button"

/** Money inputs take digits only, at most seven (the API caps a price well under that). */
export const digits = (raw: string) => raw.replace(/\D/g, "").slice(0, 7)

/**
 * One idempotency key per publish attempt. A retry after a lost response reuses it, so
 * the server returns the first listing instead of creating a second; `renew()` is called
 * once the attempt has succeeded or the seller changed what they are publishing.
 */
export function useAttemptKey() {
  const ref = useRef<string | null>(null)
  return {
    get: () => (ref.current ??= crypto.randomUUID()),
    renew: () => {
      ref.current = null
    },
  }
}

/** A labelled money field («₽» prefix). `invalid` marks it when the server named its bound. */
export function MoneyField({
  label,
  value,
  onChange,
  placeholder,
  invalid,
}: {
  label: string
  value: string
  onChange: (next: string) => void
  placeholder?: string
  invalid?: boolean
}) {
  return (
    <label className="wp-field">
      <span className="wp-lab">{label}</span>
      <span className="wp-money-inp" style={invalid ? { outline: "2px solid rgb(var(--wp-bad))" } : undefined}>
        <span className="wp-rub">₽</span>
        <input
          inputMode="numeric"
          placeholder={placeholder ?? "0"}
          value={value}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(digits(e.target.value))}
        />
      </span>
    </label>
  )
}

/** The inline error strip of a form: red, announced, with the mapped message. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <div className="wp-verdict wp-low" role="alert">
      <Icon name="alert" size={15} />
      {children}
    </div>
  )
}

/** «Cobrarás» / «El comprador pagará»: the two lines under the price. */
export function Summary({
  label,
  collect,
  pay,
  feePct,
}: {
  label: string
  collect: number
  pay: number
  feePct: string
}) {
  const t = useTranslations("wigglypop")
  return (
    <div className="wp-sum wp-panel wp-pad">
      <div className="wp-ln">
        <span>{label}</span>
        <b className="wp-num">₽{fmt(collect)}</b>
      </div>
      <div className="wp-ln">
        <span>{t("vender.sumPay", { pct: feePct })}</span>
        <b className="wp-num">₽{fmt(pay)}</b>
      </div>
    </div>
  )
}

/** The publish button with the reason it is disabled written under it. */
export function PublishBar({
  label,
  busy,
  disabled,
  why,
  onPublish,
}: {
  label: string
  busy: boolean
  disabled: boolean
  why: string
  onPublish: () => void
}) {
  const t = useTranslations("wigglypop")
  return (
    <div className="wp-col" style={{ gap: 6 }}>
      <Button variant="accent" size="lg" className="wp-block" disabled={disabled} loading={busy} onClick={onPublish}>
        {busy ? t("vender.publishing") : label}
      </Button>
      {why && (
        <span className="wp-faint" style={{ textAlign: "center", fontSize: 12.5 }}>
          {why}
        </span>
      )}
    </div>
  )
}

/** What the seller sees once it is live: links to the listing and to Mi puesto. */
export function PublishedPanel({
  name,
  sub,
  listingId,
  onMore,
}: {
  name: string
  sub: string
  listingId: number | null
  onMore: () => void
}) {
  const t = useTranslations("wigglypop")
  return (
    <div className="wp-empty">
      <span className="wp-done-mark">
        <Icon name="check" size={30} stroke={3} />
      </span>
      <h3>{t("vender.doneTitle")}</h3>
      <p>
        <b>{name}</b> {t("vender.doneBody", { sub })}
      </p>
      <div className="wp-row wp-wrap" style={{ justifyContent: "center" }}>
        {listingId !== null && (
          <Link href={marketHref({ anuncio: listingId })} className={buttonClasses({ variant: "accent" })}>
            {t("vender.doneView")}
          </Link>
        )}
        <Button variant="neutral" onClick={onMore}>
          {t("vender.doneMore")}
        </Button>
        <Link href={`${MARKET_PATH}/puesto`} className={buttonClasses({ variant: "ghost" })}>
          {t("vender.doneStall")}
        </Link>
      </div>
    </div>
  )
}
