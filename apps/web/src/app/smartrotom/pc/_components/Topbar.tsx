"use client"

import type { RefObject } from "react"
import { useTranslations } from "next-intl"
import { usePcUi } from "../_stores/pcUiStore"
import { hasAnyFilter } from "../_utils/filters"
import { Button, Icon, Input, Kbd } from "./ui"

export interface TopbarProps {
  onOpenFilters: () => void
  /** The page owns the `/` shortcut; it focuses the field through this ref. */
  searchRef?: RefObject<HTMLInputElement | null>
}

/** Search and Filtros, nothing else: the rest of the controls live in the sidebar and the box tools. */
export function Topbar({ onOpenFilters, searchRef }: TopbarProps) {
  const t = useTranslations("pc")
  const search = usePcUi((s) => s.search)
  const setSearch = usePcUi((s) => s.setSearch)
  const filters = usePcUi((s) => s.filters)
  const filtering = hasAnyFilter(filters, "")

  return (
    <div className="flex flex-none items-center gap-3 px-3.5 pb-1 pt-3">
      <div className="relative min-w-0 flex-1">
        <Icon
          name="search"
          size={17}
          className="pointer-events-none absolute left-[0.8125rem] top-1/2 -translate-y-1/2 text-pc-fg-subtle"
        />
        <Input
          ref={searchRef}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t("topbar.searchAriaLabel")}
          placeholder={t("topbar.searchPlaceholder")}
          className="rounded-xl pl-10 pr-10"
        />
        {search ? (
          <Button
            variant="ghost"
            iconOnly
            aria-label={t("topbar.clearSearch")}
            onClick={() => setSearch("")}
            size="sm"
            className="absolute right-1 top-1/2 -translate-y-1/2"
          >
            <Icon name="x" size={14} />
          </Button>
        ) : (
          <span className="absolute right-[0.6875rem] top-1/2 -translate-y-1/2">
            <Kbd>/</Kbd>
          </span>
        )}
      </div>

      <Button variant="neutral" active={filtering} aria-label={t("topbar.filters")} title={t("topbar.filters")} onClick={onOpenFilters}>
        <Icon name="sliders" size={17} />
        <span className="pcq-699:hidden">{t("topbar.filtersLabel")}</span>
      </Button>
    </div>
  )
}
