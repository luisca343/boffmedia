"use client"

import * as React from "react"
import { Seg, Select, Empty, Button, Skeleton, ToolBar, ToolFilterRow, ToolSearch, cn } from "@boffmedia/ui"
import { useKeysV3 } from "./useKeysV3"
import { useToolT, KEYS_NS } from "../i18n"
import { MiscHeader, MetaCounts } from "../shared/MiscHeader"
import { KvCard, KeyModal, type KvModalStrings } from "./kv-kit"

export function KeysView() {
  const t = useToolT(KEYS_NS)
  const {
    q, setQ, filter, setFilter, sort, setSort, list, counts, loading,
    selected, game, modalOpen, detailLoading, open, close, resetFilters,
  } = useKeysV3()

  const modalStrings: KvModalStrings = {
    developer: t("developer"),
    publisher: t("publisher"),
    release: t("release"),
    platforms: t("platforms"),
    genres: t("genres"),
    officialSite: t("officialSite"),
    free: t("free"),
    freeNote: t("freeNote"),
    priceUnknown: t("priceUnknown"),
    priceNow: t("priceNow"),
    priceSteam: t("priceSteam"),
    tabInfo: t("tabInfo"),
    tabPrice: t("tabPrice"),
    tabMedia: t("tabMedia"),
    viewSteam: t("viewSteam"),
    loading: t("detailLoading"),
    stock: t("stock"),
    available: t("available"),
    delivered: t("delivered"),
  }

  return (
    <main className="pb-[0.625rem]">
      <MiscHeader
        title={`${t("titlePre")} ${t("titleEm")}`}
        sub={t("sub")}
        meta={
          <MetaCounts
            items={[
              { value: counts.total, label: t("statTotal") },
              { value: counts.available, label: t("statAvailable") },
              { value: counts.given, label: t("statDelivered") },
            ]}
          />
        }
      />

      <ToolBar className="mb-[1.375rem]" note={t("resultCount", { n: list.length })}>
        <ToolSearch shortcut value={q} onChange={setQ} placeholder={t("searchPlaceholder")} className="min-w-[14.375rem] flex-1" />
        <ToolFilterRow label={t("sortLabel")}>
        <Seg
          value={filter}
          onChange={(v) => setFilter(v as "available" | "all")}
          options={[
            { value: "available", label: t("filterAvailable") },
            { value: "all", label: t("filterAll") },
          ]}
        />
        <div className="w-full sm:w-auto sm:min-w-[17rem]">
          <Select
            value={sort}
            onChange={(v) => setSort(v as typeof sort)}
            label={t("sortLabel")}
            labelPosition="inside"
            options={[
              { value: "estado", label: t("sortEstado") },
              { value: "stock", label: t("sortStock") },
              { value: "nombre", label: t("sortNombre") },
            ]}
          />
        </div>
        </ToolFilterRow>
      </ToolBar>

      {/* ── grid ───────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(18.75rem,1fr))] gap-[1rem]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="border border-line bg-panel">
              <Skeleton h={130} className="border-0" />
              <div className="flex flex-col gap-[0.625rem] p-[1rem]">
                <Skeleton w="70%" h={18} />
                <Skeleton w="40%" h={12} />
              </div>
            </div>
          ))}
        </div>
      ) : list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(18.75rem,1fr))] gap-[1rem] max-[600px]:grid-cols-1">
          {list.map((item) => (
            <KvCard
              key={`${item.name}-${item.given}`}
              item={item}
              cta={t("cardCta")}
              availableLabel={t("available")}
              deliveredLabel={t("delivered")}
              onOpen={open}
            />
          ))}
        </div>
      ) : (
        <Empty icon="key" title={t("emptyTitle")} description={q ? t("emptySearch", { q }) : t("emptyLead")}>
          <Button variant="pri" icon="refresh" onClick={resetFilters}>
            {t("clearFilters")}
          </Button>
        </Empty>
      )}

      {modalOpen && selected && (
        <KeyModal item={selected} game={game} loading={detailLoading} onClose={close} t={modalStrings} />
      )}
    </main>
  )
}
