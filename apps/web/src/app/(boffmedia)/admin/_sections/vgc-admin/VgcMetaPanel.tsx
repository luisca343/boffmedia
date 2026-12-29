"use client"

import { useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Tabs } from "@boffmedia/ui"
import { AvFrame } from "../../_components/ui/av-frame"
import { useVgcSmogon } from "./VgcSmogonFetcher"
import { useVgcChampions } from "./VgcChampionsFetcher"
import { useVgcLimitless } from "./VgcLimitlessFetcher"

type Tab = "smogon" | "champions" | "limitless"

/** What each data source puts in the section's shared frame. */
export interface VgcSource {
  /** Records it holds, for its tab. Undefined until the list has loaded. */
  count?: number
  meta?: ReactNode
  actions: ReactNode
  side: ReactNode
  body: ReactNode
}

/**
 * The three sources stay mounted, so their counts show on the tabs, an import
 * keeps reporting from another tab, and the tab strip never loses focus.
 */
export function VgcMetaPanel() {
  const t = useTranslations("admin.vgc")
  const [tab, setTab] = useState<Tab>("smogon")
  const sources: Record<Tab, VgcSource> = {
    smogon: useVgcSmogon(),
    champions: useVgcChampions(),
    limitless: useVgcLimitless(),
  }
  const source = sources[tab]

  return (
    <AvFrame
      view={tab}
      title={t("title")}
      meta={source.meta}
      actions={source.actions}
      side={source.side}
      tabs={
        <Tabs
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          aria-label={t("sources")}
          className="border-b-0"
          tabs={[
            { value: "smogon", label: t("tabSmogon"), count: sources.smogon.count },
            { value: "champions", label: t("tabChampions"), count: sources.champions.count },
            { value: "limitless", label: t("tabLimitless"), count: sources.limitless.count },
          ]}
        />
      }
    >
      {source.body}
    </AvFrame>
  )
}
