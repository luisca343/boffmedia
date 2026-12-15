"use client"

import type { MouseEvent } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { Icon, type IconName } from "../ui"
import { useLoginPrompt } from "../modals/LoginPromptModal"

const BASE = "/smartrotom/wigglypop"

interface Tab {
  key: "mercado" | "tratos" | "vender" | "guardados" | "puesto"
  href: string
  icon: IconName
  labelKey: string
}

const TABS: Tab[] = [
  { key: "mercado", href: BASE, icon: "store", labelKey: "nav.market" },
  { key: "tratos", href: `${BASE}/tratos`, icon: "inbox", labelKey: "nav.deals" },
  { key: "vender", href: `${BASE}/vender`, icon: "plus", labelKey: "nav.sellButton" },
  { key: "guardados", href: `${BASE}/guardados`, icon: "heart", labelKey: "nav.saved" },
  { key: "puesto", href: `${BASE}/puesto`, icon: "user", labelKey: "nav.myStall" },
]

/**
 * The bottom bar. `wp-tabs` is `display:none` and turns on at the `wpq-xs` container
 * width (<= 699px) by itself: this component never measures anything. Five tabs as the
 * canvas: Vender in the centre as the raised blob, Guardados (and its Lo busco) beside it,
 * because the top bar's heart is hidden at that width. Real links; signed out, every tab
 * but Mercado opens the login prompt instead.
 */
export function BottomTabs({
  signedIn,
  dealsMine,
  dealsPartial = false,
}: {
  signedIn: boolean
  /** Deals waiting on the viewer: the badge on Tratos. */
  dealsMine: number
  /** A deal list failed to load, so the count may be short: the badge reads «N+». */
  dealsPartial?: boolean
}) {
  const t = useTranslations("wigglypop")
  const pathname = usePathname()
  const ask = useLoginPrompt((s) => s.ask)

  return (
    <nav className="wp-tabs" aria-label={t("nav.sectionsAria")}>
      {TABS.map((tab) => {
        const active = tab.href === BASE ? pathname === BASE : pathname.startsWith(tab.href)
        const sell = tab.key === "vender"
        const needsLogin = tab.key !== "mercado"
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={[active ? "wp-on" : "", sell ? "wp-sell" : ""].filter(Boolean).join(" ") || undefined}
            onClick={(e: MouseEvent) => {
              if (needsLogin && !signedIn) {
                e.preventDefault()
                ask()
              }
            }}
          >
            {sell ? (
              <span className="wp-blob">
                <Icon name="plus" size={20} stroke={2.4} />
              </span>
            ) : (
              <Icon name={tab.icon} size={22} />
            )}
            <span>{t(tab.labelKey)}</span>
            {tab.key === "tratos" && dealsMine > 0 && (
              <span className="wp-nbadge">{dealsPartial ? `${dealsMine}+` : dealsMine}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
