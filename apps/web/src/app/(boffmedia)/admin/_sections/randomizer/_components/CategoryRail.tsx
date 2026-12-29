"use client"

import { useRef } from "react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslations } from "next-intl"
import { Icon, SearchInput, Select } from "@boffmedia/ui"
import type { RandomizerSettings } from "@boffmedia/pack-schema"
import { cn } from "@/lib/utils"
import { CATEGORIES } from "./catalog"
import { categoryCount } from "./catalog-view"
import { useRandomizerUi } from "./RandomizerUiContext"

/**
 * Setting search and the category column. Each category says how many of its
 * settings differ from their defaults. Arrow keys move the selection; on a
 * phone the column becomes a select.
 */
export function CategoryRail() {
  const t = useTranslations("randomizer")
  const ui = useRandomizerUi()
  const form = useFormContext<RandomizerSettings>()
  const values = (useWatch({ control: form.control }) as Record<string, unknown>) ?? {}
  const listRef = useRef<HTMLElement>(null)

  const open = (id: string) => {
    ui.setActiveCat(id)
    ui.setQuery("")
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0
    if (!step) return
    e.preventDefault()
    const i = CATEGORIES.findIndex((c) => c.id === ui.activeCat)
    const id = CATEGORIES[Math.min(CATEGORIES.length - 1, Math.max(0, i + step))].id
    open(id)
    listRef.current?.querySelector<HTMLButtonElement>(`[data-cat="${id}"]`)?.focus()
  }

  return (
    <div className="flex w-[15.625rem] shrink-0 flex-col border-r border-solid border-line max-lg:w-auto max-lg:border-b max-lg:border-r-0">
      <div id="rz-search-box" className="p-4 pb-3.5 max-lg:px-7 max-md:px-4">
        <SearchInput value={ui.query} onChange={ui.setQuery} placeholder={t("chrome.searchAll")} />
      </div>

      <div className="px-7 pb-3.5 max-md:px-4 lg:hidden">
        <Select
          aria-label={t("chrome.categories")}
          value={ui.activeCat}
          onChange={open}
          options={CATEGORIES.map((cat) => {
            const n = categoryCount(cat, values)
            return { value: cat.id, label: n > 0 ? `${t(cat.labelKey)} (${n})` : t(cat.labelKey) }
          })}
        />
      </div>

      <nav
        ref={listRef}
        aria-label={t("chrome.categories")}
        onKeyDown={onKeyDown}
        className="bm-scroll min-h-0 flex-1 overflow-y-auto border-t border-solid border-line max-lg:hidden"
      >
        {CATEGORIES.map((cat) => {
          const n = categoryCount(cat, values)
          const active = cat.id === ui.activeCat && !ui.query.trim()
          return (
            <button
              key={cat.id}
              type="button"
              data-cat={cat.id}
              aria-current={active || undefined}
              onClick={() => open(cat.id)}
              className={cn(
                "focus-inset flex w-full cursor-pointer items-center gap-3 border-b border-l-2 border-solid border-b-line py-2.5 pl-3.5 pr-4 text-left font-body text-14 font-semibold text-txt",
                active ? "border-l-accent bg-panel-2" : "border-l-transparent hover:bg-panel",
              )}
            >
              <Icon name={cat.icon} size={16} className={cn("shrink-0", active ? "text-accent" : "text-txt-muted")} />
              <span className="min-w-0 flex-1 break-words">{t(cat.labelKey)}</span>
              {n > 0 && <span className="text-13 tabular-nums text-accent">{n}</span>}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
