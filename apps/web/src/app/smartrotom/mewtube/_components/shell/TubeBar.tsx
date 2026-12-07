"use client"

import { Suspense, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { I, SearchField, cx } from "../ui"
import { MEWTUBE_BASE } from "../../_utils/youtube"

export const SEARCH_INPUT_ID = "mtb-search-input"
const QUERY_MAX = 100

function BarSearch() {
  const t = useTranslations("mewtube.shell")
  const router = useRouter()
  const params = useSearchParams()
  const onSearchPage = usePathname() === `${MEWTUBE_BASE}/search`
  const urlQuery = onSearchPage ? (params.get("q") ?? "") : ""
  const [value, setValue] = useState(urlQuery)

  useEffect(() => {
    setValue(urlQuery)
  }, [urlQuery])

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const q = value.trim().slice(0, QUERY_MAX)
    if (!q) return
    router.push(`${MEWTUBE_BASE}/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <form role="search" action={`${MEWTUBE_BASE}/search`} method="get" onSubmit={submit} className="min-w-[180px] flex-[0_1_320px]">
      <SearchField
        id={SEARCH_INPUT_ID}
        name="q"
        label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        maxLength={QUERY_MAX}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoComplete="off"
      />
    </form>
  )
}

function Tab({ href, current, children }: { href: string; current: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cx(
        "flex h-full items-center whitespace-nowrap px-3.5 font-mtb-display text-mtb-card transition-colors max-[1099px]:px-2.5 max-[899px]:px-2",
        current ? "text-mtb-ink shadow-mtb-tab" : "text-mtb-ink-2 hover:text-mtb-accent-text",
      )}
    >
      {children}
    </Link>
  )
}

/**
 * MewTube's header (D-32): one row from 768 px up, 64 px tall and 48 px in a
 * short window. Inicio, Biblioteca and Cortos; there is no bell, upload
 * button or account link here (RotomNav holds the only bell).
 */
export function TubeBar() {
  const t = useTranslations("mewtube.shell")
  const pathname = usePathname()
  return (
    <header className="box-border flex h-mtb-bar shrink-0 items-center gap-x-7 border-b border-mtb-line bg-mtb-bg px-mtb-gutter mtb-short:h-mtb-bar-short max-[1099px]:gap-x-3 max-[899px]:gap-x-2">
      <Link href={MEWTUBE_BASE} aria-label={t("homeLabel")} className="flex h-full shrink-0 items-center gap-2.5 text-mtb-ink">
        <span className="grid h-[30px] w-[30px] place-items-center rounded-mtb-md bg-mtb-accent text-mtb-accent-ink mtb-short:h-7 mtb-short:w-7 mtb-short:rounded-mtb-sm">
          <I.play size={14} />
        </span>
        <span className="font-mtb-wordmark text-mtb-wordmark">
          Mew<span className="text-mtb-wordmark-tone">tube</span>
        </span>
      </Link>
      <nav aria-label={t("sections")} className="flex h-full shrink-0 gap-x-1">
        <Tab href={MEWTUBE_BASE} current={pathname === MEWTUBE_BASE}>
          {t("tabHome")}
        </Tab>
        <Tab href={`${MEWTUBE_BASE}/library`} current={pathname === `${MEWTUBE_BASE}/library`}>
          {t("tabLibrary")}
        </Tab>
        <Tab href={`${MEWTUBE_BASE}/shorts`} current={pathname === `${MEWTUBE_BASE}/shorts`}>
          {t("tabShorts")}
        </Tab>
      </nav>
      <span aria-hidden="true" className="min-w-0 flex-1" />
      <Suspense fallback={<div className="min-w-[180px] flex-[0_1_320px]" />}>
        <BarSearch />
      </Suspense>
    </header>
  )
}
