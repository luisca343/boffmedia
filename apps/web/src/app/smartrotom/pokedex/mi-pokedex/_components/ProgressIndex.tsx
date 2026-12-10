"use client"

import Link from "next/link"
import { useRef, type KeyboardEvent, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { paginaParam, samePagina, type Pagina } from "../_utils/progreso"

export type IndexItem = {
  pagina: Pagina
  label: string
  /** A count or a figure in the item's right slot (kept in tabular figures). */
  count?: ReactNode
  /** 0..100: draws a meter under the label (regions). */
  meter?: number
  /** Spoken name of the item when the label alone is not enough. */
  aria?: string
}

/**
 * The left index of Progreso: Resumen, the regions with meters, then the other pages with counts. Each
 * item is a link to `?pagina=…` (so it can be shared) that selects in place; the arrows move between
 * items. aria-current marks the page that is open.
 */
export function ProgressIndex({
  current,
  top,
  regions,
  rest,
  onSelect,
}: {
  current: Pagina
  top: IndexItem[]
  regions: IndexItem[]
  rest: IndexItem[]
  onSelect: (pagina: Pagina) => void
}) {
  const t = useTranslations("pokedex")
  const nav = useRef<HTMLElement>(null)

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return
    const links = Array.from(nav.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [])
    const at = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (at < 0) return
    e.preventDefault()
    const next = e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : Math.max(0, Math.min(links.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))
    links[next]?.focus()
  }

  const row = (item: IndexItem) => {
    const active = samePagina(item.pagina, current)
    return (
      <li key={paginaParam(item.pagina)}>
        <Link
          href={`?pagina=${paginaParam(item.pagina)}`}
          replace
          scroll={false}
          prefetch={false}
          aria-current={active ? "page" : undefined}
          aria-label={item.aria}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
            e.preventDefault()
            onSelect(item.pagina)
          }}
          className={`grid min-h-9 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-[5px] px-2.5 py-1 text-[14px] ${
            active ? "bg-pk-gr-3 font-semibold text-pk-tx-1 shadow-[inset_3px_0_0_rgb(var(--pk-p-400))]" : "text-pk-tx-2 hover:bg-pk-gr-1 hover:text-pk-tx-1"
          }`}
        >
          <span className="truncate">{item.label}</span>
          {item.count !== undefined && <span className="font-pk-mono text-[12px] tabular-nums text-pk-tx-2">{item.count}</span>}
          {item.meter !== undefined && (
            <span aria-hidden="true" className="col-span-2 mt-0.5 block h-1 overflow-hidden rounded-[2px] bg-pk-gr-3">
              <i className="block h-full bg-pk-tx-2" style={{ width: `${item.meter}%` }} />
            </span>
          )}
        </Link>
      </li>
    )
  }

  return (
    <nav ref={nav} aria-label={t("progreso.indexLabel")} onKeyDown={onKeyDown} className="flex flex-col gap-3">
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">{top.map(row)}</ul>
      <div className="flex flex-col gap-1">
        <h2 className="m-0 px-2.5 text-[13px] font-semibold text-pk-tx-3">{t("progreso.regionsGroup")}</h2>
        {regions.length === 0 ? (
          <span aria-hidden="true" className="pk-sk mx-2.5 block h-24" />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">{regions.map(row)}</ul>
        )}
      </div>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">{rest.map(row)}</ul>
    </nav>
  )
}
