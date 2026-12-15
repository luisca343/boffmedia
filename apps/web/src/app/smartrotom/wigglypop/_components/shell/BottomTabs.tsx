"use client"

import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Icon, type IconName } from "../ui"
import { useLoginPrompt } from "../modals/LoginPromptModal"

const BASE = "/smartrotom/wigglypop"

interface Tab {
  key: "mercado" | "tratos" | "vender" | "puesto"
  href: string
  icon: IconName
  labelKey: string
}

const TABS: Tab[] = [
  { key: "mercado", href: BASE, icon: "store", labelKey: "nav.market" },
  { key: "tratos", href: `${BASE}/tratos`, icon: "inbox", labelKey: "nav.deals" },
  { key: "vender", href: `${BASE}/vender`, icon: "plus", labelKey: "nav.sellButton" },
  { key: "puesto", href: `${BASE}/anuncios`, icon: "user", labelKey: "nav.myStall" },
]

/**
 * The bottom bar. `wp-tabs` is `display:none` and turns on at the `wpq-xs` container
 * width (<= 699px) by itself: this component never measures anything. Vender sits in the
 * centre as the raised blob; Guardados joins in a later slice.
 */
export function BottomTabs({
  signedIn,
  dealsMine,
}: {
  signedIn: boolean
  /** Deals waiting on the viewer: the badge on Tratos. */
  dealsMine: number
}) {
  const t = useTranslations("wigglypop")
  const pathname = usePathname()
  const router = useRouter()
  const ask = useLoginPrompt((s) => s.ask)

  return (
    <nav className="wp-tabs" aria-label={t("nav.sectionsAria")}>
      {TABS.map((tab) => {
        const active = tab.href === BASE ? pathname === BASE : pathname.startsWith(tab.href)
        const sell = tab.key === "vender"
        const needsLogin = tab.key !== "mercado"
        return (
          <button
            key={tab.key}
            type="button"
            aria-current={active ? "page" : undefined}
            className={[active ? "wp-on" : "", sell ? "wp-sell" : ""].filter(Boolean).join(" ")}
            onClick={() => (needsLogin && !signedIn ? ask() : router.push(tab.href))}
          >
            {sell ? (
              <span className="wp-blob">
                <Icon name="plus" size={20} stroke={2.4} />
              </span>
            ) : (
              <Icon name={tab.icon} size={22} />
            )}
            <span>{t(tab.labelKey)}</span>
            {tab.key === "tratos" && dealsMine > 0 && <span className="wp-nbadge">{dealsMine}</span>}
          </button>
        )
      })}
    </nav>
  )
}
