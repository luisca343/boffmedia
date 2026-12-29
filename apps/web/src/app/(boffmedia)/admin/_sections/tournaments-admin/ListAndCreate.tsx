"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import {
  Banner,
  Button,
  ConfirmDialog,
  Empty,
  LoadingState,
  SearchInput,
  Select,
  Table,
  type SortState,
} from "@boffmedia/ui"
import { AvFrame, AvSidePanel, AvToolbar } from "../../_components/ui/av-frame"
import { AvAction, AvMoreMenu, AvProgressBar, AvRowActions } from "../../_components/ui/av-kit"
import { sortTournaments, tnPhaseOfLife, type TnPhaseOfLife } from "@/components/boffmedia/ui/tournaments/tn-status"
import { useTournaments } from "@/hooks/tournaments/useTournaments"
import type { TournamentSummaryApi } from "@/services/api/boffmedia/tournamentsService"
import { FORMATS } from "./constants"
import { CreateForm } from "./CreateForm"
import type { ManageTab } from "./Manage"
import { TournamentTag, TwoLines, useTournamentDate } from "./parts"

const STATES: TnPhaseOfLife[] = ["live", "registration", "upcoming", "draft", "completed", "cancelled"]

export function ListAndCreate({ onSelect }: { onSelect: (slug: string, tab?: ManageTab) => void }) {
  const t = useTranslations("tournaments")
  const tc = useTranslations("admin.crud")
  const { tournaments, isLoading, error, refetch } = useTournaments()
  const date = useTournamentDate()

  const [searchTerm, setSearchTerm] = useState("")
  const [state, setState] = useState("")
  const [format, setFormat] = useState("")
  const [sort, setSort] = useState<SortState | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  // What the click that would lose the form was for: closing it, or opening a row.
  const [discard, setDiscard] = useState<{ run: () => void } | null>(null)
  const guard = (run: () => void) => (createOpen && dirty ? setDiscard({ run }) : run())
  const closeCreate = () => { setCreateOpen(false); setDirty(false) }
  const open = (tn: TournamentSummaryApi, tab?: ManageTab) => guard(() => onSelect(tn.slug, tab))

  const term = searchTerm.trim().toLowerCase()
  const narrowed = term !== "" || state !== "" || format !== ""
  const filtered = sortTournaments(tournaments).filter(
    (tn) =>
      (!term || tn.name.toLowerCase().includes(term) || tn.slug.toLowerCase().includes(term) || tn.gameTitle?.toLowerCase().includes(term) || tn.phaseNames?.some(name => name.toLowerCase().includes(term))) &&
      (!state || tnPhaseOfLife(tn.status, tn.registrationOpen) === state) &&
      (!format || tn.format === format),
  )
  if (sort) {
    const time = (tn: TournamentSummaryApi) => (tn.startDate ? new Date(tn.startDate).getTime() : 0)
    filtered.sort((a, b) =>
      (sort.key === "startDate" ? time(a) - time(b) : a.name.toLowerCase().localeCompare(b.name.toLowerCase())) * sort.dir,
    )
  }

  const live = tournaments.filter((tn) => tn.status === "live").length
  const loaded = !isLoading && !error

  const entrants = (tn: TournamentSummaryApi) =>
    tn.maxParticipants ? (
      <span className="flex items-center gap-3">
        <span className="min-w-14 whitespace-nowrap tabular-nums">
          {tn.participantCount} / {tn.maxParticipants}
        </span>
        <AvProgressBar value={tn.participantCount} max={tn.maxParticipants} tone="neutral" className="w-[4.5rem] max-lg:hidden" />
      </span>
    ) : (
      <span className="tabular-nums">{tn.participantCount}</span>
    )

  const startDate = (tn: TournamentSummaryApi) => {
    const text = date(tn.startDate)
    if (text) return text
    // Only a tournament still to be played is missing its date.
    const ahead = tn.status === "draft" || tn.status === "registration"
    return <span className={ahead ? "text-warn-fg" : "text-txt-dim"}>{t("noDate")}</span>
  }

  return (
    <AvFrame
      title={t("title")}
      meta={
        loaded && (
          <>
            <span>{t("listCount", { count: tournaments.length })}</span>
            {live > 0 && <span>{t("listLive", { count: live })}</span>}
          </>
        )
      }
      actions={
        <Button icon="plus" variant={createOpen ? "default" : "pri"} disabled={createOpen} onClick={() => setCreateOpen(true)}>
          {t("newTournament")}
        </Button>
      }
      side={
        <AvSidePanel open={createOpen} onClose={() => guard(closeCreate)} title={t("newTournament")}>
          <CreateForm
            onDirty={() => setDirty(true)}
            onCancel={() => guard(closeCreate)}
            onCreated={(slug) => { closeCreate(); refetch(); onSelect(slug) }}
          />
        </AvSidePanel>
      }
    >
      <AvToolbar>
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t("searchTournaments")}
          className="min-w-[12.5rem] max-w-[23.75rem] flex-1"
        />
        <Select
          aria-label={t("colStatus")}
          value={state}
          onChange={setState}
          options={[{ value: "", label: t("allStates") }, ...STATES.map((s) => ({ value: s, label: t(`statusLabel.${s}`) }))]}
          className="w-auto"
        />
        <Select
          aria-label={t("colFormat")}
          value={format}
          onChange={setFormat}
          options={[{ value: "", label: t("allFormats") }, ...FORMATS.map((f) => ({ value: f, label: t(`formatLabel.${f}`) }))]}
          className="w-auto"
        />
      </AvToolbar>

      {error ? (
        <Banner tone="bad" title={tc("errorTitle", { plural: t("plural") })}>
          <p>{error}</p>
          <Button size="sm" icon="refresh" className="mt-3" onClick={refetch}>
            {tc("retry")}
          </Button>
        </Banner>
      ) : isLoading ? (
        <LoadingState size="panel" title={tc("loading", { plural: t("plural") })} />
      ) : filtered.length === 0 ? (
        <Empty
          size="panel"
          icon={narrowed ? "search" : "sword"}
          title={narrowed ? tc("noResultsTitle") : tc("emptyTitle", { plural: t("plural") })}
          description={narrowed ? tc("noResultsLead") : tc("emptyLead", { singular: t("singular") })}
        >
          {narrowed && (
            <Button variant="ghost" onClick={() => { setSearchTerm(""); setState(""); setFormat("") }}>
              {tc("clearSearch")}
            </Button>
          )}
        </Empty>
      ) : (
        <Table
          dense
          foldBelow="lg"
          columns={[
            { key: "name", label: t("colName"), width: "36%", className: "max-w-0", sortable: true, fold: "title" },
            { key: "status", label: t("colStatus"), className: "whitespace-nowrap", fold: "status" },
            { key: "entrants", label: t("colEntrants"), fold: "meta" },
            { key: "startDate", label: t("colDate"), className: "whitespace-nowrap", sortable: true, fold: "meta" },
            { key: "actions", label: tc("actions"), srOnly: true, align: "right", fold: "value" },
          ]}
          rows={filtered.map((tn) => ({
            id: String(tn.id),
            name: (
              <button
                type="button"
                onClick={() => open(tn)}
                className="focus-ring group/open block w-full min-w-0 py-2 text-left"
              >
                <TwoLines
                  title={<span className="block truncate group-hover/open:text-accent-bright">{tn.name}</span>}
                  sub={
                    <span className="block truncate font-normal text-txt-dim">
                      {[t(`formatLabel.${tn.format}`), tn.gameTitle].filter(Boolean).join(" · ")}
                    </span>
                  }
                />
              </button>
            ),
            status: <TournamentTag status={tn.status} registrationOpen={tn.registrationOpen} />,
            entrants: entrants(tn),
            startDate: startDate(tn),
            actions: (
              <AvRowActions>
                {tn.status === "live" ? (
                  <Button size="sm" className="mr-1.5" onClick={() => open(tn)}>{t("open")}</Button>
                ) : (
                  <AvAction name="edit" aria-label={t("editConfig")} onClick={() => open(tn, "config")} />
                )}
                <AvMoreMenu
                  items={[
                    { label: t("open"), icon: "arrowRight", onSelect: () => open(tn) },
                    { label: t("editConfig"), icon: "edit", onSelect: () => open(tn, "config") },
                    { label: tc("viewAction"), icon: "external", onSelect: () => window.open(`/torneos/${tn.slug}`, "_blank", "noreferrer") },
                  ]}
                />
              </AvRowActions>
            ),
          }))}
          rowKey={(r) => String(r.id)}
          sort={sort}
          onSortChange={setSort}
        />
      )}

      <ConfirmDialog
        open={discard !== null}
        title={tc("discardTitle")}
        body={tc("discardLead")}
        confirmLabel={tc("discardAction")}
        onClose={() => setDiscard(null)}
        onConfirm={() => { setDiscard(null); discard?.run() }}
      />
    </AvFrame>
  )
}
