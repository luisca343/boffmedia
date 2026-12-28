"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { ConfirmDialog, Empty, LoadingState, Select, Table } from "@boffmedia/ui"
import { AvAction, AvAlert, AvCell, AvRowActions } from "../../_components/ui/av-kit"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import type { ApiResponse } from "@/services/http/core"
import type { Participant } from "@boffmedia/shared"

type Status = "registered" | "confirmed" | "declined" | "removed"

const STATUSES: Status[] = ["registered", "confirmed", "declined", "removed"]

export function ParticipantsPanel({ eventId }: { eventId: number }) {
  const t = useTranslations("admin.events.participants")
  const [rows, setRows] = useState<Participant[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [removing, setRemoving] = useState<Participant | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await EventsService.getEventParticipants(eventId)
      setRows(res.success ? (res.data ?? []) : [])
      if (!res.success) setError(res.userMessage ?? t("loadError"))
    } catch (e) {
      setRows([])
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [eventId, t])

  useEffect(() => {
    load()
  }, [load])

  const run = async (
    participantId: number,
    fn: () => Promise<ApiResponse<unknown>>
  ) => {
    setBusy(participantId)
    setError(null)
    try {
      const res = await fn()
      // `error` is the machine code (CONFLICT, BAD_REQUEST); only
      // `userMessage` is meant to be read. And a failed mutation changed
      // nothing, so re-listing after one just hid the failure.
      if (!res.success) setError(res.userMessage ?? t("actionError"))
      else await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  if (rows === null) return <LoadingState size="panel" title={t("loading")} />

  const nameOf = (p: Participant) => p.nickname ?? `#${p.participantId}`

  return (
    <>
      <p className="mb-3 max-w-[70ch] font-body text-13 text-txt-muted">
        <span className="font-semibold text-txt">{t("count", { count: rows.length })}</span> · {t("desc")}
      </p>
      {error && <AvAlert tone="bad" className="mb-3">{error}</AvAlert>}

      {rows.length === 0 ? (
        <Empty size="panel" icon="users" title={t("empty")} />
      ) : (
        <Table
          dense
          foldBelow="lg"
          rowKey={(row) => String(row.id)}
          columns={[
            { key: "member", label: t("colMember"), width: "50%", className: "max-w-0", fold: "title" },
            { key: "status", label: t("colStatus"), fold: "meta" },
            { key: "actions", label: t("remove"), srOnly: true, align: "right", fold: "value" },
          ]}
          rows={rows.map((p) => ({
            id: String(p.id),
            member: <AvCell icon="user" title={nameOf(p)} sub={t("userId", { id: p.userId ?? "—" })} />,
            status: (
              <Select
                value={p.status}
                size="sm"
                className="w-[10rem]"
                aria-label={t("colStatus")}
                options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))}
                disabled={busy === p.participantId}
                onChange={(v) =>
                  run(p.participantId, () =>
                    EventsService.setParticipantStatus(eventId, p.participantId, v as Status),
                  )
                }
              />
            ),
            actions: (
              <AvRowActions>
                <AvAction
                  name="trash"
                  aria-label={t("remove")}
                  disabled={busy === p.participantId}
                  onClick={() => setRemoving(p)}
                />
              </AvRowActions>
            ),
          }))}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        title={t("removeTitle", { name: removing ? nameOf(removing) : "" })}
        body={t("removeLead")}
        confirmLabel={t("remove")}
        tone="bad"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return
          const { participantId } = removing
          setRemoving(null)
          void run(participantId, () => EventsService.removeParticipant(eventId, participantId))
        }}
      />
    </>
  )
}
