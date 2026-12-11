"use client"
import { useState, useMemo } from "react"
import { useTranslations } from "next-intl"
import { useGetAllMoves } from "@/hooks/pokemon/useGetAllMoves"
import { ScreenShell } from "../_components/ScreenShell"
import { ConsultaTabs } from "../_components/ConsultaTabs"
import { PageHead } from "../_components/PageHead"
import { RefList } from "../_components/RefList"
import { SearchField } from "../_components/SearchField"
import { RetryButton, ScreenMessage, SkeletonRows } from "../_components/ScreenState"
import { MoveDetailPane } from "./_components/MoveDetailPane"
import { getMoveTranslationKey, getTranslatedMoveName } from "@/utils/pokemonTranslations"

export default function MovimientosPage() {
  const t = useTranslations("pokedex")
  const { moves, isLoading, error, refetch } = useGetAllMoves()
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<string | null>(null)

  const nameOf = (name: string) => getTranslatedMoveName(name, t)
  const descOf = (name: string) => {
    const key = `${getMoveTranslationKey(name)}_description`
    return t.has(key) ? t(key) : ""
  }
  const items = useMemo(() => {
    const all = moves ?? []
    const term = q.trim().toLowerCase()
    const mapped = all.map((x) => ({
      key: x.name,
      title: nameOf(x.name),
      alias: x.name,
      desc: descOf(x.name),
      count: x.count,
      href: `/smartrotom/pokedex/movimientos/${encodeURIComponent(x.name)}`,
    }))
    const filtered = term
      ? mapped.filter((m) => m.title.toLowerCase().includes(term) || m.key.toLowerCase().includes(term) || m.desc.toLowerCase().includes(term))
      : mapped
    return filtered.sort((a, b) => b.count - a.count)
  }, [moves, q, t])

  const activeKey = selected ?? items[0]?.key ?? null

  return (
    <ScreenShell>
      <ConsultaTabs current="movimientos" />
      <PageHead title={t("movimientos_title")} hideTitle />

      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <SearchField value={q} onChange={setQ} placeholder={t("movimientos_search_placeholder")} />
        </div>
        <span role="status" className="flex-none whitespace-nowrap font-pk-mono text-xs tabular-nums text-pk-surface-300">
          {!moves ? "" : items.length === moves.length ? t("movimientos_count", { count: moves.length }) : t("movimientos_countOf", { shown: items.length, total: moves.length })}
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0">
          {isLoading && !moves ? (
            <SkeletonRows label={t("movimientos_loading")} />
          ) : error && !moves ? (
            <ScreenMessage tone="error" title={t("ref_load_error")} action={<RetryButton onClick={() => void refetch()} label={t("dexlist_retry")} />} />
          ) : items.length ? (
            <RefList items={items} activeKey={activeKey} onSelect={setSelected} countText={(count) => t("learnersCount", { count })} label={t("movimientos_title")} />
          ) : (
            <ScreenMessage title={t("movimientos_no_results")} hint={t("dexlist_no_results_hint")} />
          )}
        </div>

        {/* Beside the list only where both fit; below xl each row links to its detail page. */}
        <aside className="hidden flex-col gap-6 xl:sticky xl:top-0 xl:flex">{activeKey && <MoveDetailPane moveKey={activeKey} />}</aside>
      </div>
    </ScreenShell>
  )
}
