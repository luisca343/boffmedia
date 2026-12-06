"use client"

import * as React from "react"
import { ToolSearch, Select, Empty, ErrorState, Button, Icon, Skeleton, Spinner, ToolBar, ToolBarSpacer, cn, useFormat, CAPTION } from "@boffmedia/ui"
import { useSteamFreeV3 } from "./useSteamFreeV3"
import { useToolT, STEAMFREE_NS } from "../i18n"
import { MiscHeader, MetaCounts } from "../shared/MiscHeader"
import { SfCard, SfModal, type SfStrings } from "./sf-kit"

export function SteamFreeView() {
  const t = useToolT(STEAMFREE_NS)
  const format = useFormat()
  const {
    q,
    setQ,
    sort,
    setSort,
    list,
    stats,
    now,
    loading,
    error,
    refresh,
    fetchedAt,
    searchUrl,
    selected,
    detail,
    modalOpen,
    detailLoading,
    open,
    close,
    clearSearch,
  } = useSteamFreeV3()

  const strings: SfStrings = {
    claim: t("claim"),
    details: t("details"),
    close: t("close"),
    endsIn: t("endsIn"),
    endsUnknown: t("endsUnknown"),
    ended: t("ended"),
    deadline: t("deadline"),
    keep: t("keep"),
    keepNote: t("keepNote"),
    weekend: t("weekend"),
    weekendNote: t("weekendNote"),
    saves: t("saves"),
    reviews: t("reviews"),
    noReviews: t("noReviews"),
    developer: t("developer"),
    publisher: t("publisher"),
    release: t("release"),
    platforms: t("platforms"),
    genres: t("genres"),
    officialSite: t("officialSite"),
    tabInfo: t("tabInfo"),
    tabMedia: t("tabMedia"),
    detailLoading: t("detailLoading"),
    viewSteam: t("viewSteam"),
    mediaN: (n: number) => t("mediaN", { n }),
  }

  const currencyFormatter = new Intl.NumberFormat(format.intlLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
  const savedValue = currencyFormatter.format(stats.valueCents / 100)

  return (
    <main className="pb-[0.625rem]">
      <MiscHeader
        title={`${t("titlePre")} ${t("titleEm")}`}
        sub={t("sub")}
        meta={
          <MetaCounts
            items={[
              { value: stats.count, label: t("statFree") },
              { value: stats.keepCount, label: t("statKeep") },
              stats.valueCents > 0 && { value: savedValue, label: t("statValue") },
            ]}
          />
        }
      />

      <ToolBar className="mb-[0.625rem]">
        <ToolSearch shortcut value={q} onChange={setQ} placeholder={t("searchPlaceholder")} className="min-w-[14.375rem] flex-1" />
        <div className="w-full sm:w-auto sm:min-w-[16rem]">
          <Select
            value={sort}
            onChange={(v) => setSort(v as typeof sort)}
            label={t("sortLabel")}
            labelPosition="inside"
            options={[
              { value: "ends", label: t("sortEnds") },
              { value: "value", label: t("sortValue") },
              { value: "rating", label: t("sortRating") },
              { value: "name", label: t("sortName") },
            ]}
          />
        </div>
        <ToolBarSpacer />
        {/* Not `loading`: that hides the label behind a spinner and the bar jumps.
            The spinner takes the icon's place, the label and width stay. */}
        <Button
          variant="ghost"
          voice="quiet"
          icon={loading ? undefined : "refresh"}
          onClick={() => {
            if (!loading) refresh()
          }}
          aria-busy={loading || undefined}
          className={loading ? "cursor-default" : undefined}
        >
          {loading && <Spinner size={13} aria-hidden="true" />}
          {t("refresh")}
        </Button>
      </ToolBar>

      {/* Steam is the authority here, so say when this snapshot was taken. */}
      <div className={cn(CAPTION, "mb-[1.375rem] flex flex-wrap items-center gap-[0.625rem] text-txt-dim")}>
        {fetchedAt && (
          <span className="inline-flex items-center gap-[0.375rem]">
            <Icon name="clock" size={12} />
            {t("updated", { time: format.time(new Date(fetchedAt), { hour: "2-digit", minute: "2-digit" }) })}
          </span>
        )}
        {searchUrl && (
          <a
            href={searchUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-[0.375rem] text-txt-muted underline-offset-4 transition-colors duration-fast hover:text-accent hover:underline"
          >
            <Icon name="steam" size={12} />
            {t("sourceLink")}
          </a>
        )}
      </div>

      {/* ── grid ───────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-[1rem]">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="border border-line bg-panel">
              <Skeleton h={150} className="border-0" />
              <div className="flex flex-col gap-[0.625rem] p-[1rem]">
                <Skeleton w="70%" h={18} />
                <Skeleton w="45%" h={12} />
                <Skeleton w="35%" h={24} />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState title={t("errorTitle")} description={t("errorLead")}>
          <Button variant="pri" icon="refresh" onClick={refresh}>
            {t("retry")}
          </Button>
        </ErrorState>
      ) : list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-[1rem] max-[600px]:grid-cols-1">
          {list.map((game) => (
            <SfCard key={game.steamID} game={game} now={now} t={strings} onOpen={open} />
          ))}
        </div>
      ) : q ? (
        <Empty icon="search" title={t("emptySearchTitle")} description={t("emptySearch", { q })}>
          <Button variant="pri" icon="refresh" onClick={clearSearch}>
            {t("clearSearch")}
          </Button>
        </Empty>
      ) : (
        <Empty icon="gift" title={t("emptyTitle")} description={t("emptyLead")}>
          <Button variant="ghost" icon="refresh" onClick={refresh}>
            {t("refresh")}
          </Button>
        </Empty>
      )}

      {modalOpen && selected && (
        <SfModal game={selected} detail={detail} loading={detailLoading} now={now} t={strings} onClose={close} />
      )}
    </main>
  )
}
