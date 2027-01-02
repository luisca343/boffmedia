"use client"
import { useEffect, useRef, useState } from "react"
import { ThemedLayer } from "../behavior/ThemedLayer"
import { createPortal } from "react-dom"
import { useLocale, useTranslations } from "next-intl"
import type { NotificationResponseDto } from "@boffmedia/shared"
import { X } from "@boffmedia/ui"
import Link from "next/link"
import { SR_FOCUS_RING } from "../ui/focus"
import { useStarBankStore } from "@/app/smartrotom/starbank/_stores/useStarBankStore"
import { mixedNotice, type Extra, type ParcelText } from "./mixedNotice"
import { Plate } from "./Plate"
import type { OwnedApp } from "./useOwnedApps"

type Award = {
  app: string
  name: string
  url: string | null
  estado: "concedido" | "sin_sitio" | "ya_tenido"
}
export type Notice = NotificationResponseDto & { premios?: Award[]; extras?: Extra[] }

export function describeReward(prizes: Award[], owned?: OwnedApp[]) {
  const fresh = prizes.filter((p) => p.estado !== "ya_tenido")
  const visible = fresh.length ? fresh : prizes
  const outside = visible.filter((p) => {
    const row = owned?.find((a) => a.clave === p.app)
    return row ? !row.installed : p.estado === "sin_sitio"
  })
  const inside = visible.filter((p) => !outside.includes(p))
  const full = owned?.length
    ? owned.filter((a) => a.installed).length >= 48
    : outside.some((p) => p.estado === "sin_sitio")
  return { visible, outside, inside, full, previous: !fresh.length }
}

type Props = { notice: Notice; owned?: OwnedApp[]; onApps: () => void; onRead: () => void }

export function RewardNotice({ notice, owned, onApps, onRead, brief = false }: Props & { brief?: boolean }) {
  const t = useTranslations("smartrotom.rewards")
  const parcel = useTranslations("smartrotom.rewards.parcel") as ParcelText
  const locale = useLocale()
  const hide = useStarBankStore(s => s.hideBalances)
  const mixed = notice.extras?.length ? mixedNotice(notice.premios ?? [], notice.extras, locale, hide, parcel) : null
  const { visible, outside, inside, full, previous } = describeReward(notice.premios ?? [], owned)
  const names = (list: Award[]) => new Intl.ListFormat(locale).format(list.map((p) => p.name))
  const n = visible.length
  const title = !n ? notice.title : previous ? t("mission") : t("won", { apps: names(visible) })
  const body = !n
    ? notice.body
    : previous
      ? t("already", { apps: names(visible), n })
      : !outside.length
        ? t("inDock", { n })
        : inside.length
          ? t("mixed", { inside: names(inside), outside: names(outside) })
          : t(full ? "noSpace" : "saved", { n })
  const first = inside[0]
  const link = first?.url && /^[a-z0-9_-]+$/i.test(first.url) ? first.url : null
  const action = `${SR_FOCUS_RING} inline-flex items-center min-h-10 sm:min-h-8 mt-2 border border-sr-line px-3 text-sm font-bold hover:text-sr-accent`
  return (
    <div className="flex items-start gap-3">
      <div aria-hidden className={brief ? "absolute left-4 -top-2" : "relative"}>
        {(n ? visible : [{ name: "Misiones", url: "misiones" }]).slice(0, brief ? 2 : 1).map((a, i) => (
          <div key={i} className={i ? "absolute left-2 top-3.5" : ""}>
            <Plate
              name={a.name}
              url={a.url}
              size={brief ? (n > 1 ? 54 : 72) : 44}
              off={outside.some((p) => p.url === a.url)}
            />
          </div>
        ))}
      </div>
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className={brief ? "font-display font-bold text-[19px] leading-tight" : "font-bold text-sm"}>
          {mixed?.title ?? title}
        </p>
        <p className={`mt-1 text-sr-txt-muted ${brief ? "text-sm" : "text-[13px]"}`}>{mixed?.body ?? body}</p>
        {!brief && (
          <p className="text-xs mt-1 text-sr-txt-muted">
            {!notice.isRead && t("unread") + " · "}
            <time dateTime={notice.createdAt}>
              {new Date(notice.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
            </time>
          </p>
        )}
        {mixed?.box ? (
          <Link href="/smartrotom/misiones/caja" className={action} onClick={onRead}>{mixed.action}</Link>
        ) : (mixed ? mixed.apps : !!outside.length) ? (
          <button className={action} type="button" onClick={onApps}>
            {t(full ? "makeRoom" : "see")}
          </button>
        ) : !mixed && !brief && link ? (
          <Link href={`/smartrotom/${link}`} className={action} onClick={onRead}>
            {t("open", { apps: first.name })}
          </Link>
        ) : null}
      </div>
    </div>
  )
}

export function RewardBanner({ below, close, ...props }: Props & { below: boolean; close: () => void }) {
  const t = useTranslations("smartrotom.rewards")
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const remaining = useRef(props.notice.premios?.some((p) => p.estado === "sin_sitio") ? 10000 : 6000)
  const dismiss = useRef(close)
  useEffect(() => {
    dismiss.current = close
  }, [close])
  useEffect(() => {
    if (hover || focused) return
    const start = Date.now()
    const timer = setTimeout(() => dismiss.current(), remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current = Math.max(1500, remaining.current - (Date.now() - start))
    }
  }, [hover, focused])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.stopImmediatePropagation()
      event.preventDefault()
      dismiss.current()
    }
    window.addEventListener("keydown", escape, true)
    return () => window.removeEventListener("keydown", escape, true)
  }, [])
  return createPortal(
    <ThemedLayer scope="">
      <article
        data-reward-banner
        role="status"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation()
            close()
          }
        }}
        className={`fixed right-3 z-[100] w-[min(372px,calc(100vw-24px))] min-h-20 text-sr-txt pl-[100px] pr-12 py-3.5 drop-shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:duration-[320ms] motion-safe:slide-in-from-top-3 ${below ? "bottom-4" : "top-[66px]"}`}
      >
        <div className="absolute inset-0 -z-10 cut-corner cut-corner-edge bg-sr-panel border-2 border-black" />
        <RewardNotice {...props} brief />
        <button
          className={`absolute right-2 top-3 p-2 ${SR_FOCUS_RING}`}
          type="button"
          aria-label={t("close")}
          onClick={close}
        >
          <X size={18} />
        </button>
      </article>
    </ThemedLayer>,
    document.body,
  )
}
