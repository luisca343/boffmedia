"use client"

import { useMemo, useState } from "react"
import { useVgcT } from "../../i18n";
import {
  DkApp,
  DkBody,
  DkEmpty,
  DkSeg,
  DkSkelList,
  DkStat,
} from "@boffmedia/ui/datakit"
import { Button, Icon, ToolSearch, ToolActions, ToolHeader, ToolHeaderButton } from "@boffmedia/ui"
import { useToolActionLabels } from "../../../tool-action-labels"
import { useSessions, useBuilderPresets } from "../../tracker-core/hooks/useVgcDb"
import type { Session } from "../../tracker-core/types"
import { TrSessionRow } from "../_components/TrSessionRow"
import { careerFromSummaries, useSessionSummaries } from "../_components/useSessionSummaries"
import { NewSessionDialog } from "../_components/NewSessionDialog"
import { DuplicateSessionDialog } from "../_components/DuplicateSessionDialog"
import { ExportImportDialog } from "../_components/ExportImportDialog"

type Filter = "all" | "ladder" | "tournament"

export function TrackerHomeView() {
  const t = useVgcT("tracker")
  const {
    sessions,
    archivedSessions,
    loading,
    create: createSession,
    remove: removeSession,
    archive: archiveSession,
    unarchive: unarchiveSession,
    refresh: refreshSessions,
  } = useSessions()
  const { presets: builderPresets } = useBuilderPresets()
  const selectablePresets = builderPresets

  const allSessions = useMemo(() => [...sessions, ...archivedSessions], [sessions, archivedSessions])
  const summaries = useSessionSummaries(allSessions)
  const career = useMemo(() => careerFromSummaries(allSessions, summaries), [allSessions, summaries])

  const [filter, setFilter] = useState<Filter>("all")
  const [q, setQ] = useState("")
  const [showArchived, setShowArchived] = useState(false)
  const [showNewSession, setShowNewSession] = useState(false)
  const [duplicating, setDuplicating] = useState<Session | null>(null)
  const actionLabels = useToolActionLabels()
  const [showExportImport, setShowExportImport] = useState(false)

  const counts = useMemo(
    () => ({
      all: allSessions.length,
      ladder: allSessions.filter((s) => s.type === "ladder").length,
      tournament: allSessions.filter((s) => s.type === "tournament").length,
    }),
    [allSessions],
  )

  const match = (s: Session) => {
    if (filter !== "all" && s.type !== filter) return false
    if (q.trim() && !s.label.toLowerCase().includes(q.trim().toLowerCase())) return false
    return true
  }
  const active = sessions.filter(match)
  const archived = archivedSessions.filter(match)

  const presetOf = (s: Session) => selectablePresets.find((p) => p.id === s.activePresetId)

  const handleCreateSession = async (data: Omit<Session, "id" | "startedAt">) => {
    await createSession({ id: crypto.randomUUID(), startedAt: Date.now(), ...data })
    setShowNewSession(false)
  }
  const handleDuplicate = async (data: Omit<Session, "id" | "startedAt">) => {
    await createSession({ id: crypto.randomUUID(), startedAt: Date.now(), ...data })
    setDuplicating(null)
  }

  return (
    <DkApp>
      <ToolHeader
        density="bar"
        title={t("title")}
        actions={
          <div className="flex min-w-0 items-center gap-1">
            <ToolHeaderButton
              label={t("buttons.teams", { count: builderPresets.length })}
              onClick={() => window.location.assign("/pokemon/teambuilder")}
            />
            <ToolActions
              labels={actionLabels}
              rare={["import", "export"]}
              onImport={() => setShowExportImport(true)}
              onExport={() => setShowExportImport(true)}
            />
            <ToolHeaderButton
              tone="primary"
              icon="plus"
              label={t("buttons.newSession")}
              iconOnlyBelow="sm"
              onClick={() => setShowNewSession(true)}
              className="ml-1"
            />
          </div>
        }
      />

      <DkBody>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <DkStat value={career.sessions} label={t("career.sessions")} />
            <DkStat value={`${career.wins}–${career.losses}`} label={t("career.record")} />
            <DkStat value={`${career.winRate}%`} label={t("career.winRate")} tone={career.winRate >= 50 ? "pos" : "neg"} />
            <DkStat value={career.bestElo} label={t("career.bestElo")} tone="accent" />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <DkSeg
              value={filter}
              onChange={(v) => setFilter(v as Filter)}
              ariaLabel={t("filters.sessionType")}
              options={[
                { value: "all", label: t("filters.all"), count: counts.all },
                { value: "ladder", label: t("filters.ladder"), count: counts.ladder },
                { value: "tournament", label: t("filters.tournaments"), count: counts.tournament },
              ]}
            />
            <ToolSearch size="sm" value={q} onChange={setQ} placeholder={t("search.session")} className="min-w-[min(15rem,100%)] flex-1 sm:max-w-[20rem] sm:flex-none" />
          </div>

          {loading ? (
            <DkSkelList rows={6} h={62} gap={7} />
          ) : (
            <>
              <div className="grid gap-[0.4375rem]">
                {active.length === 0 ? (
                  <DkEmpty
                    icon="sword"
                    title={t("empty.noSessions")}
                    lead={q ? t("empty.noMatch", { q }) : t("empty.noSessionsHint")}
                  >
                    {(q || filter !== "all") && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setQ("")
                          setFilter("all")
                        }}
                      >
                        {t("filters.clear")}
                      </Button>
                    )}
                  </DkEmpty>
                ) : (
                  active.map((s) => (
                    <TrSessionRow
                      key={s.id}
                      session={s}
                      summary={summaries[s.id]}
                      preset={presetOf(s)}
                      onDuplicate={() => setDuplicating(s)}
                      onArchive={() => archiveSession(s.id)}
                      onDelete={() => removeSession(s.id)}
                    />
                  ))
                )}
              </div>

              {archived.length > 0 && (
                <div className="grid gap-[0.625rem]">
                  <button
                    type="button"
                    onClick={() => setShowArchived((v) => !v)}
                    aria-expanded={showArchived}
                    className="inline-flex items-center gap-[0.4375rem] justify-self-start border-0 bg-transparent py-[0.375rem] font-mono text-11 font-semibold uppercase leading-none tracking-caps text-txt-dim transition-colors hover:text-txt"
                  >
                    <Icon name="chevron" size={13} style={{ transform: showArchived ? "none" : "rotate(-90deg)" }} />
                    {showArchived ? t("archive.hideArchived") : t("archive.showArchived", { count: archived.length })}
                  </button>
                  {showArchived && (
                    <div className="grid gap-[0.4375rem]">
                      {archived.map((s) => (
                        <TrSessionRow
                          key={s.id}
                          session={s}
                          summary={summaries[s.id]}
                          preset={presetOf(s)}
                          onDuplicate={() => setDuplicating(s)}
                          onUnarchive={() => unarchiveSession(s.id)}
                          onDelete={() => removeSession(s.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </DkBody>

      {showNewSession && (
        <NewSessionDialog presets={selectablePresets} onConfirm={handleCreateSession} onClose={() => setShowNewSession(false)} />
      )}
      {duplicating && <DuplicateSessionDialog source={duplicating} onConfirm={handleDuplicate} onClose={() => setDuplicating(null)} />}
      {showExportImport && <ExportImportDialog onImportDone={refreshSessions} onClose={() => setShowExportImport(false)} />}
    </DkApp>
  )
}
