"use client"

import { useEffect, useRef, type KeyboardEvent } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { CONSULTA_TABS, consultaHref, consultaTabStore, type ConsultaTab } from "../_hooks/useConsultaTab"
import { useDexCounts } from "../_hooks/useDexCounts"
import { ALL_TYPES } from "../_utils/typeColors"

/**
 * The three Consulta destinations as links, not a tablist: each is its own route. All three stay in
 * the Tab order; the arrow keys, Home and End also move focus along the row (Enter follows the link).
 * Opening any of them stores it, so key 4 of the band returns to the last one.
 */
export function ConsultaTabs({ current }: { current: ConsultaTab }) {
  const t = useTranslations("pokedex")
  const counts = useDexCounts()
  const links = useRef<(HTMLAnchorElement | null)[]>([])

  useEffect(() => {
    consultaTabStore.set(current)
  }, [current])

  const countOf: Record<ConsultaTab, number | undefined> = {
    tipos: ALL_TYPES.length,
    movimientos: counts.moves,
    habilidades: counts.abilities,
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const at = links.current.findIndex((el) => el === document.activeElement)
    if (at < 0 || e.ctrlKey || e.metaKey || e.altKey) return
    const last = CONSULTA_TABS.length - 1
    const next = e.key === "ArrowRight" ? Math.min(at + 1, last) : e.key === "ArrowLeft" ? Math.max(at - 1, 0) : e.key === "Home" ? 0 : e.key === "End" ? last : -1
    if (next < 0) return
    e.preventDefault()
    links.current[next]?.focus()
  }

  return (
    <nav aria-label={t("consulta.tabsLabel")} onKeyDown={onKeyDown} className="flex h-10 shrink-0 items-stretch gap-1 border-b border-pk-ln-2">
      {CONSULTA_TABS.map((tab, i) => {
        const label = t(`consulta.tab.${tab}`)
        const count = countOf[tab]
        const isCurrent = tab === current
        return (
          <Link
            key={tab}
            ref={(el) => {
              links.current[i] = el
            }}
            href={consultaHref(tab)}
            aria-current={isCurrent ? "page" : undefined}
            aria-label={count === undefined ? label : t("consulta.tabAria", { label, count })}
            className={`inline-flex items-center gap-2 px-3 max-[399px]:gap-0 max-[399px]:px-2 text-[14px] font-semibold underline-offset-[6px] hover:underline focus-visible:underline ${
              isCurrent ? "text-pk-tx-1 shadow-[inset_0_-3px_0_rgb(var(--pk-p-400))]" : "text-pk-tx-2 hover:text-pk-tx-1"
            }`}
          >
            <span>{label}</span>
            <span aria-hidden="true" className="min-w-[3ch] text-left font-pk-mono max-[399px]:hidden text-[13px] font-medium tabular-nums text-pk-tx-2">
              {count === undefined ? "" : count}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
