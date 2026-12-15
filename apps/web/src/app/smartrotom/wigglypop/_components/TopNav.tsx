"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { WigglypopMark } from "@boffmedia/ui"
import { fmt } from "../_utils/format"
import { useMarketUrl } from "../_hooks/useMarketUrl"
import { cartCount, useCartStore } from "../_stores/cartStore"
import { Button, Icon, type IconName } from "./ui"
import { useLoginPrompt } from "./modals/LoginPromptModal"
import { CestaSheet } from "./cesta/CestaSheet"

const BASE = "/smartrotom/wigglypop"

interface NavItem {
  key: "mercado" | "tratos" | "puesto"
  href: string
  labelKey: string
  icon: IconName
  /** Needs a signed-in player: signed out, the click opens the login prompt. */
  gated: boolean
}

// Mi puesto: the seller's own stall (KPIs, every listing, reviews).
const NAV: NavItem[] = [
  { key: "mercado", href: BASE, labelKey: "nav.market", icon: "store", gated: false },
  { key: "tratos", href: `${BASE}/tratos`, labelKey: "nav.deals", icon: "inbox", gated: true },
  { key: "puesto", href: `${BASE}/puesto`, labelKey: "nav.myStall", icon: "user", gated: true },
]

/**
 * The marketplace's own top bar, under SmartRotom's Rotom nav: brand, the three
 * sections, search, wallet, Vender. At the narrow container widths the CSS hides the
 * section buttons (the bottom tabs take over) and the wallet label shortens: this
 * component renders everything once and lets `.wp-top` decide.
 *
 * The wallet is the player's real StarBank balance, `—` while it loads (never a fake 0).
 */
export function TopNav({
  balance,
  signedIn,
  dealsMine,
}: {
  balance: number | null
  signedIn: boolean
  /** Deals waiting on the viewer: the badge on «Tratos». */
  dealsMine: number
}) {
  const t = useTranslations("wigglypop")
  const pathname = usePathname()
  const router = useRouter()
  const ask = useLoginPrompt((s) => s.ask)
  const { state, setSearch, setCesta } = useMarketUrl()

  // The cart lives in localStorage: the count only exists after mount, or the server HTML disagrees.
  const cartLines = useCartStore((s) => s.lines)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const cestaN = mounted ? cartCount(cartLines) : 0
  const savedOn = pathname.startsWith(`${BASE}/guardados`)

  // The box is typed into freely and written to the URL after a pause, so a request does
  // not fire per keystroke. It follows the URL back (Back, «Limpiar filtros»).
  const [text, setText] = useState(state.q)
  useEffect(() => setText(state.q), [state.q])
  useEffect(() => {
    if (text.trim() === state.q.trim()) return
    const id = window.setTimeout(() => setSearch(text), 300)
    return () => window.clearTimeout(id)
    // `state.q` / `setSearch` change with every URL write; only the text drives the timer.
  }, [text])

  const go = (item: NavItem) => (item.gated && !signedIn ? ask() : router.push(item.href))
  const activeKey = pathname.startsWith(`${BASE}/tratos`)
    ? "tratos"
    : pathname.startsWith(`${BASE}/puesto`)
      ? "puesto"
      : "mercado"

  return (
    <>
    <header className="wp-top">
      <Link href={BASE} className="wp-brand" aria-label="Wigglypop">
        <WigglypopMark size={34} />
        <span>Wigglypop</span>
      </Link>

      <nav className="wp-nav" aria-label={t("nav.sectionsAria")}>
        {NAV.map((item) => {
          const on = item.key === activeKey
          return (
            <button
              key={item.key}
              type="button"
              className={on ? "wp-on" : undefined}
              aria-current={on ? "page" : undefined}
              onClick={() => go(item)}
            >
              <Icon name={item.icon} size={18} />
              {t(item.labelKey)}
              {item.key === "tratos" && dealsMine > 0 && <span className="wp-nbadge">{dealsMine}</span>}
            </button>
          )
        })}
      </nav>

      <label className="wp-search">
        <Icon name="search" size={17} />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("nav.searchPlaceholder")}
          aria-label={t("nav.searchAriaLabel")}
        />
      </label>

      <div className="wp-tools">
      <Link
        href={`${BASE}/guardados`}
        className={savedOn ? "wp-ibtn wp-savedbtn wp-on" : "wp-ibtn wp-savedbtn"}
        aria-label={t("nav.saved")}
        aria-current={savedOn ? "page" : undefined}
        onClick={(e) => {
          if (!signedIn) {
            e.preventDefault()
            ask()
          }
        }}
      >
        <Icon name="heart" size={20} />
      </Link>
      <button
        type="button"
        className="wp-ibtn"
        aria-label={t("nav.cestaAria", { count: cestaN })}
        onClick={() => setCesta(true)}
      >
        <Icon name="basket" size={20} />
        {cestaN > 0 && <span className="wp-cnt">{cestaN}</span>}
      </button>
      {signedIn ? (
        <Link href="/smartrotom/starbank" className="wp-wallet" aria-label={t("nav.walletAria")}>
          <small>{t("nav.walletLabel")}</small>
          <b className="wp-num">{balance === null ? "—" : `₽${fmt(balance)}`}</b>
        </Link>
      ) : (
        <Button variant="neutral" onClick={ask}>
          <Icon name="login" size={16} />
          {t("login.signIn")}
        </Button>
      )}

      <Button
        variant="accent"
        onClick={() => (signedIn ? router.push(`${BASE}/vender`) : ask())}
        className="wp-sellbtn"
      >
        <Icon name="plus" size={16} />
        {t("nav.sellButton")}
      </Button>
      </div>
    </header>
    {state.cesta && <CestaSheet onClose={() => setCesta(false)} />}
    </>
  )
}
