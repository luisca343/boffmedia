"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useBalance, useBidkeaAccount, usePendingCount } from "../_hooks/queries"
import { useCesta } from "../_hooks/useCesta"
import { fmtMoney } from "../_utils/money"
import { BkIcon } from "./BkIcon"
import { BIDKEA_MARK } from "./CatalogueStates"
import { COUNT_RED, FOCUS, IB } from "./classes"

export const BIDKEA_BASE = "/smartrotom/bidkea"
export const SEARCH_PARAM = "q"

export type BkSection = "catalogo" | "recogida"

/** The sections shipped in SL1, in nav order. Later slices add theirs here; none is shown early. */
export const SECTIONS: { id: BkSection; href: string }[] = [
  { id: "catalogo", href: BIDKEA_BASE },
  { id: "recogida", href: `${BIDKEA_BASE}/recogida` },
]

export function sectionOf(pathname: string): BkSection {
  return pathname.startsWith(`${BIDKEA_BASE}/recogida`) ? "recogida" : "catalogo"
}

/** The search text lives in `?q=`. On Catálogo it is replaced in place; from another section it goes to Catálogo. */
export function useSearchQuery(): [string, (value: string) => void] {
  const params = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const query = params.get(SEARCH_PARAM) ?? ""
  const setQuery = (value: string) => {
    if (sectionOf(pathname) !== "catalogo") {
      router.push(value ? `${BIDKEA_BASE}?${SEARCH_PARAM}=${encodeURIComponent(value)}` : BIDKEA_BASE)
      return
    }
    const url = new URL(window.location.href)
    if (value) url.searchParams.set(SEARCH_PARAM, value)
    else url.searchParams.delete(SEARCH_PARAM)
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`)
  }
  return [query, setQuery]
}

const NAV_LINK =
  `flex h-10 items-center gap-1.5 rounded-[3px] px-3 font-bold hover:bg-bk-board aria-[current=page]:bg-bk-ink aria-[current=page]:text-bk-paper ` +
  `bkq-short:h-8 bkq-short:px-2 bkq-short:text-[13px] ${FOCUS}`

/**
 * The top bar: the Bidkea mark (to Catálogo), the shipped sections with the red count of pieces
 * waiting on Recogida, search, the Cesta with its count and «Tu saldo» (a dash while it loads,
 * nothing when signed out or without a StarBank account). Under 760 the sections move to the
 * bottom bar and the balance steps out (RF-01, RF-02).
 */
export function TopBar() {
  const t = useTranslations("bidkea.shell")
  const pathname = usePathname()
  const section = sectionOf(pathname)
  const account = useBidkeaAccount()
  const balance = useBalance()
  const pending = usePendingCount()
  const cesta = useCesta()
  const [query, setQuery] = useSearchQuery()

  const showBalance = account.state === "ready" && balance.data !== null
  const balanceText = balance.isSuccess && typeof balance.data === "number" ? fmtMoney(balance.data) : t("balance.loading")

  return (
    <header className="flex h-14 flex-none items-center gap-3.5 bg-bk-paper px-5 bkq-short:h-11 bkq-short:gap-2 bkq-short:px-3 bkq-phone:gap-1.5 bkq-phone:px-2.5">
      <Link
        href={BIDKEA_BASE}
        aria-label={t("home")}
        className={`flex h-10 flex-none items-center gap-2 text-[22px] font-extrabold tracking-[-.03em] bkq-short:text-lg ${FOCUS}`}
      >
        <img src={BIDKEA_MARK} alt="" width={34} height={34} className="block h-[34px] w-[34px] bkq-short:h-7 bkq-short:w-7" />
        <span className="bkq-phone:hidden">{t("brand")}</span>
      </Link>

      <nav aria-label={t("nav.label")} className="flex gap-0.5 bkq-narrow:hidden">
        {SECTIONS.map((item) => (
          <Link key={item.id} href={item.href} className={NAV_LINK} aria-current={section === item.id ? "page" : undefined}>
            {t(`nav.${item.id}`)}
            {item.id === "recogida" && pending > 0 ? (
              <>
                <span className={COUNT_RED} aria-hidden="true">
                  {pending}
                </span>
                <span className="bk-vh">{t("nav.pending", { count: pending })}</span>
              </>
            ) : null}
          </Link>
        ))}
      </nav>

      <label className="relative ml-auto flex h-10 min-w-[110px] max-w-[300px] flex-1 items-center gap-2 rounded-[3px] border-2 border-bk-line bg-bk-bg px-3 focus-within:border-bk-ink bkq-short:h-8 bkq-narrow:max-w-none">
        <BkIcon name="search" />
        <span className="bk-vh">{t("search.label")}</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search.placeholder")}
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-bk-ink outline-none placeholder:text-bk-dim placeholder:opacity-100"
        />
      </label>

      <button
        type="button"
        className={`${IB} bkq-short:h-9 bkq-short:w-9 bkq-phone:h-11 bkq-phone:w-11`}
        onClick={() => cesta.setOpen(true)}
        aria-label={cesta.count > 0 ? t("cesta.count", { count: cesta.count }) : t("cesta.open")}
      >
        <BkIcon name="cesta" />
        {cesta.count > 0 ? (
          <span className={`${COUNT_RED} absolute right-0 top-px`} aria-hidden="true">
            {cesta.count}
          </span>
        ) : null}
      </button>

      {showBalance ? (
        <div className="flex flex-none flex-col items-end border-l-2 border-bk-line pl-3 leading-[1.1] bkq-narrow:hidden">
          <small className="text-[11px] font-semibold text-bk-dim bkq-mid:bk-vh bkq-short:bk-vh">{t("balance.label")}</small>
          <b className="whitespace-nowrap text-[15px] font-extrabold">{balanceText}</b>
        </div>
      ) : null}
    </header>
  )
}

