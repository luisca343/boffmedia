"use client"

import { useMemo } from "react"
import { useFormContext } from "react-hook-form"
import { useTranslations } from "next-intl"
import { Button, Empty } from "@boffmedia/ui"
import type { RandomizerSettings } from "@boffmedia/pack-schema"
import { AvGroup } from "../../../_components/ui/av-frame"
import defaultSettings from "../default-settings"
import { CATEGORIES, type RzPanel } from "./catalog"
import { searchControls, type SearchHit } from "./catalog-view"
import { ControlRenderer } from "./ControlRenderer"
import { useRandomizerUi } from "./RandomizerUiContext"

const DEF = defaultSettings as unknown as Record<string, unknown>

function Panel({ panel }: { panel: RzPanel }) {
  const t = useTranslations("randomizer")
  const ui = useRandomizerUi()
  const form = useFormContext<RandomizerSettings>()

  const resetPanel = () => {
    for (const c of panel.controls) {
      form.setValue(c.field as never, DEF[c.field] as never, { shouldDirty: true, shouldValidate: true })
    }
  }

  return (
    <AvGroup
      title={t(panel.titleKey)}
      action={
        panel.controls.some((c) => ui.isChanged(c.field)) && (
          <Button variant="ghost" size="sm" voice="quiet" icon="undo" title={t("chrome.resetPanel")} onClick={resetPanel}>
            {t("chrome.reset")}
          </Button>
        )
      }
    >
      {panel.controls.map((c) => (
        <ControlRenderer key={c.field} control={c} />
      ))}
    </AvGroup>
  )
}

function CategoryHeader({ catId }: { catId: string }) {
  const t = useTranslations("randomizer")
  const cat = CATEGORIES.find((c) => c.id === catId)
  if (!cat) return null
  return (
    <div className="mb-4">
      <h3 className="font-display text-22 font-bold not-italic leading-tight text-txt">{t(cat.labelKey)}</h3>
      <p className="mt-1 max-w-[70ch] font-body text-13 text-txt-muted">{t(cat.blurbKey)}</p>
    </div>
  )
}

function SearchResults() {
  const t = useTranslations("randomizer")
  const ui = useRandomizerUi()
  const hits = useMemo(() => searchControls(ui.query, (k) => t(k)), [ui.query, t])

  const grouped = useMemo(() => {
    const map = new Map<string, SearchHit[]>()
    for (const h of hits) {
      const arr = map.get(h.category.id) ?? []
      arr.push(h)
      map.set(h.category.id, arr)
    }
    return [...map.entries()]
  }, [hits])

  return (
    <div>
      <p className="mb-4 font-body text-14 text-txt-muted">
        <b className="text-txt">{hits.length}</b> {t("chrome.searchMatches", { count: hits.length })}
      </p>
      {hits.length === 0 ? (
        <Empty size="inline" icon="search" title={t("chrome.searchNoResults")} />
      ) : (
        grouped.map(([catId, catHits]) => {
          const cat = catHits[0].category
          return (
            <AvGroup key={catId} title={t(cat.labelKey)}>
              {catHits.map((h) => (
                <ControlRenderer key={h.control.field} control={h.control} />
              ))}
            </AvGroup>
          )
        })
      )}
    </div>
  )
}

export function CategoryContent() {
  const ui = useRandomizerUi()

  if (ui.query.trim()) return <SearchResults />

  const cat = CATEGORIES.find((c) => c.id === ui.activeCat) ?? CATEGORIES[0]
  return (
    <div>
      <CategoryHeader catId={cat.id} />
      {cat.panels.map((panel) => (
        <Panel key={panel.titleKey} panel={panel} />
      ))}
    </div>
  )
}
