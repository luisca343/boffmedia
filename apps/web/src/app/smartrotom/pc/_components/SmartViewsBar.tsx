"use client"

import { useTranslations } from "next-intl"
import { usePcUi } from "../_stores/pcUiStore"
import type { SmartView } from "../_types/pc.types"
import { hasAnyFilter } from "../_utils/filters"
import { SMART_VIEWS } from "../_utils/smartViews"
import { TONE_TEXT, toneOf } from "../_utils/tones"
import { Button, ChipButton, Icon, toast, type IconName } from "./ui"

export interface SmartViewsBarProps {
  /** Called after a view is applied, so the host (the filter panel) can close. */
  onApplied?: () => void
}

/** The views row. It lives at the top of the filter panel. */
export function SmartViewsBar({ onApplied }: SmartViewsBarProps) {
  const t = useTranslations("pc")
  const filters = usePcUi((s) => s.filters)
  const search = usePcUi((s) => s.search)
  const activeView = usePcUi((s) => s.activeView)
  const savedViews = usePcUi((s) => s.savedViews)
  const applyView = usePcUi((s) => s.applyView)
  const saveView = usePcUi((s) => s.saveView)
  const deleteView = usePcUi((s) => s.deleteView)

  const filterActive = hasAnyFilter(filters, search)

  const saveCurrent = () => {
    const name = window.prompt(t("views.savePrompt"))?.trim()
    if (!name) return
    const view: SmartView = {
      id: `sv-${Date.now()}`,
      name,
      icon: "bookmark",
      tone: "info",
      filters,
      search,
      custom: true,
    }
    saveView(view)
    toast(t("views.saved", { name }), "success")
  }

  const views = [...SMART_VIEWS, ...savedViews]

  return (
    <div className="flex items-center gap-[0.4375rem] overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <span className="flex-none pr-0.5 text-[0.6875rem] font-bold uppercase tracking-[.05em] text-pc-fg-subtle">
        {t("views.title")}
      </span>

      {views.map((v) => {
        const on = activeView?.id === v.id
        const label = v.nameKey ? t(v.nameKey) : v.name ?? ""
        return (
          <div key={v.id} className="flex flex-none items-center">
            <ChipButton onClick={() => {
                applyView(v)
                onApplied?.()
              }} aria-pressed={on} active={on} className="flex-none">
              <Icon name={v.icon as IconName} size={12} className={TONE_TEXT[toneOf(v.tone)]} />
              {label}
            </ChipButton>
            {v.custom && on && (
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={t("views.delete", { name: label })}
                onClick={() => deleteView(v.id)}
                className="ml-0.5 flex-none"
              >
                <Icon name="x" size={12} />
              </Button>
            )}
          </div>
        )
      })}

      {filterActive && !activeView && (
        <ChipButton onClick={saveCurrent} className="flex-none border-dashed">
          <Icon name="bookmark" size={12} />
          {t("views.save")}
        </ChipButton>
      )}
    </div>
  )
}
