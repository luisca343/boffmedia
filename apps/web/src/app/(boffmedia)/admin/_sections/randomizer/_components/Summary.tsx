"use client"

import { useMemo } from "react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslations } from "next-intl"
import { Button, Empty, Icon } from "@boffmedia/ui"
import type { RandomizerSettings } from "@boffmedia/pack-schema"
import { cn } from "@/lib/utils"
import { FIELD_INDEX } from "./catalog"
import { changedControls } from "./catalog-view"
import { humanValue } from "./ControlRenderer"
import { useRandomizerUi } from "./RandomizerUiContext"
import { AvSidePanel } from "../../../_components/ui/av-frame"
import { AvAction } from "../../../_components/ui/av-kit"

const WARN_TEXT: Record<string, string> = {
  info: "text-txt-muted",
  warn: "text-warn",
  bad: "text-bad",
}

function jumpTo(field: string) {
  if (typeof document === "undefined") return
  window.setTimeout(() => {
    document.querySelector(`[data-field="${field}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, 60)
}

/** Every changed setting, with a jump to it and its undo. */
export function SummaryPanel() {
  const t = useTranslations("randomizer")
  const ui = useRandomizerUi()
  const form = useFormContext<RandomizerSettings>()
  const values = (useWatch({ control: form.control }) as Record<string, unknown>) ?? {}

  const rows = useMemo(() => changedControls(values), [values])
  const grouped = useMemo(() => {
    const map = new Map<string, typeof rows>()
    for (const r of rows) {
      const arr = map.get(r.category.id) ?? []
      arr.push(r)
      map.set(r.category.id, arr)
    }
    return [...map.values()]
  }, [rows])

  const goToField = (catId: string, field: string) => {
    ui.setQuery("")
    ui.setActiveCat(catId)
    ui.setSummaryOpen(false)
    ui.requestFlash(field)
    jumpTo(field)
  }

  return (
    <AvSidePanel
      open={ui.summaryOpen}
      onClose={() => ui.setSummaryOpen(false)}
      title={t("chrome.changes")}
      footer={
        rows.length > 0 && (
          <Button icon="undo" onClick={() => ui.resetAll()}>
            {t("chrome.resetAll")}
          </Button>
        )
      }
    >
      {ui.warnings.length > 0 && (
        <div className="mb-4 flex flex-col">
          {ui.warnings.map((warn, i) => (
            <button
              key={`${warn.field}-${i}`}
              type="button"
              onClick={() => goToField(FIELD_INDEX[warn.field]?.category.id ?? "general", warn.field)}
              className={cn(
                "focus-ring flex cursor-pointer items-start gap-2 border-0 bg-transparent py-2 text-left font-body text-13 leading-snug hover:underline",
                WARN_TEXT[warn.level],
              )}
            >
              <Icon name={warn.level === "info" ? "info" : "alert"} size={15} className="mt-0.5 shrink-0" />
              <span>{warn.text}</span>
            </button>
          ))}
        </div>
      )}

      {rows.length === 0 ? (
        <Empty size="inline" icon="check" title={t("chrome.summaryEmpty")} />
      ) : (
        grouped.map((catRows) => {
          const cat = catRows[0].category
          return (
            <section key={cat.id} className="mb-5">
              <h4 className="border-b border-solid border-line-2 pb-1.5 font-body text-13 font-semibold not-italic text-txt-muted">
                {t(cat.labelKey)}
              </h4>
              {catRows.map((r) => (
                <div key={r.control.field} className="flex items-center gap-2 border-b border-solid border-line py-1.5 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => goToField(cat.id, r.control.field)}
                    className="focus-ring min-w-0 flex-1 cursor-pointer border-0 bg-transparent text-left font-body text-14 text-txt hover:underline"
                  >
                    <span className="block">{t(r.control.labelKey)}</span>
                    <span className="block text-13 text-txt-muted">{humanValue(r.control, r.value, t)}</span>
                  </button>
                  <AvAction name="undo" aria-label={t("chrome.resetField")} onClick={() => ui.resetField(r.control.field)} />
                </div>
              ))}
            </section>
          )
        })
      )}
    </AvSidePanel>
  )
}
