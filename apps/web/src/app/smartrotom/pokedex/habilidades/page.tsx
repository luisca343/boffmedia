"use client"
import { useState, useMemo } from "react"
import { useTranslations } from "next-intl"
import { useGetAllAbilities } from "@/hooks/pokemon/useGetAllAbilities"
import { ScreenShell } from "../_components/ScreenShell"
import { ConsultaTabs } from "../_components/ConsultaTabs"
import { PageHead } from "../_components/PageHead"
import { RefList } from "../_components/RefList"
import { SearchField } from "../_components/SearchField"
import { RetryButton, ScreenMessage, SkeletonRows } from "../_components/ScreenState"
import { AbilityDetailPane } from "./_components/AbilityDetailPane"

export default function HabilidadesPage() {
  const t = useTranslations("pokedex")
  const { abilities, isLoading, error, refetch } = useGetAllAbilities()
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<string | null>(null)

  const nameOf = (name: string) => t(`ability_${name.replace(/\s+/g, "")}`)
  const descOf = (name: string) => {
    const key = `ability_${name.replace(/\s+/g, "")}_description`
    return t.has(key) ? t(key) : ""
  }
  const items = useMemo(() => {
    const all = abilities ?? []
    const term = q.trim().toLowerCase()
    const mapped = all.map((x) => ({
      key: x.name,
      title: nameOf(x.name),
      alias: undefined,
      desc: descOf(x.name),
      count: x.count,
      href: `/smartrotom/pokedex/habilidades/${encodeURIComponent(x.name)}`,
    }))
    const filtered = term
      ? mapped.filter((m) => m.title.toLowerCase().includes(term) || m.key.toLowerCase().includes(term) || m.desc.toLowerCase().includes(term))
      : mapped
    return filtered.sort((a, b) => b.count - a.count)
  }, [abilities, q, t])

  const activeKey = selected ?? items[0]?.key ?? null

  return (
    <ScreenShell>
      <ConsultaTabs current="habilidades" />
      <PageHead title={t("habilidades_title")} hideTitle />

      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <SearchField value={q} onChange={setQ} placeholder={t("habilidades_search_placeholder")} />
        </div>
        <span role="status" className="flex-none whitespace-nowrap font-pk-mono text-xs tabular-nums text-pk-surface-300">
          {!abilities ? "" : items.length === abilities.length ? t("habilidades_count", { count: abilities.length }) : t("habilidades_countOf", { shown: items.length, total: abilities.length })}
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0">
          {isLoading && !abilities ? (
            <SkeletonRows label={t("habilidades_loading")} />
          ) : error && !abilities ? (
            <ScreenMessage tone="error" title={t("ref_load_error")} action={<RetryButton onClick={() => void refetch()} label={t("dexlist_retry")} />} />
          ) : items.length ? (
            <RefList items={items} activeKey={activeKey} onSelect={setSelected} countText={(count) => t("learnersCount", { count })} label={t("habilidades_title")} />
          ) : (
            <ScreenMessage title={t("habilidades_no_results")} hint={t("dexlist_no_results_hint")} />
          )}
        </div>

        {/* Beside the list only where both fit; below xl each row links to its detail page. */}
        <aside className="hidden flex-col gap-6 xl:sticky xl:top-0 xl:flex">{activeKey && <AbilityDetailPane abilityKey={activeKey} />}</aside>
      </div>
    </ScreenShell>
  )
}
