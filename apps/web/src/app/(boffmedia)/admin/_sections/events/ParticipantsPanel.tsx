"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, Empty, IconButton, LoadingState, Select } from "@boffmedia/ui"
import { AvAlert, AvPanel } from "../../_components/ui/av-kit"
import { cn } from "@/lib/utils"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import type { ApiResponse } from "@/services/http/core"
import type { Participant } from "@boffmedia/shared"

type Status = "registered" | "confirmed" | "declined" | "removed"

// Status colour, shown as a dot instead of a pill so the row stays one line.
const DOT: Record<Status, string> = {
  registered: "bg-ok",
  confirmed: "bg-accent",
  declined: "bg-warn",
  removed: "bg-line-dim",
}

export function ParticipantsPanel({ eventId }: { eventId: number }) {
  const t = useTranslations("admin.events.participants")
  const [rows, setRows] = useState<Participant[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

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

  if (rows === null) {
    return (
      <AvPanel>
        <LoadingState size="panel" title={t("loading")} />
      </AvPanel>
    )
  }

  return (
    <AvPanel title={t("title")} icon="users">
      <div className="flex items-baseline gap-2 flex-wrap mb-3">
        <Badge tone="neutral">{t("count", { count: rows.length })}</Badge>
        <p className="text-12/4 text-txt-dim flex-1 min-w-[15rem]">{t("desc")}</p>
      </div>
      {error && <AvAlert tone="bad" className="mb-3">{error}</AvAlert>}

      {rows.length === 0 ? (
        <Empty size="inline" title={t("empty")} />
      ) : (
        <div className="border border-solid border-line bg-panel-2 cut-tag cut-tag-edge divide-y divide-line">
          {rows.map((p) => (
            <div key={p.id} className="flex items-center gap-2 px-3 py-1.5">
              <span
                className={cn("w-[0.4375rem] h-[0.4375rem] shrink-0 rotate-45", DOT[p.status as Status] ?? "bg-line-dim")}
                title={t(`status.${p.status}`)}
              />

              <span className="font-medium text-14/5 truncate">
                {p.nickname ?? `#${p.participantId}`}
              </span>
              <span className="font-mono text-11 text-txt-dim truncate hidden sm:inline">
                {t("userId", { id: p.userId ?? "—" })}
              </span>

              <span className="flex-1" />

              <Select
                value={p.status}
                size="sm"
                className="w-[9.375rem]"
                aria-label={t("title")}
                options={(["registered", "confirmed", "declined", "removed"] as Status[]).map((s) => ({
                  value: s,
                  label: t(`status.${s}`),
                }))}
                disabled={busy === p.participantId}
                onChange={(v) =>
                  run(p.participantId, () =>
                    EventsService.setParticipantStatus(eventId, p.participantId, v as Status),
                  )
                }
              />

              <IconButton
                name="trash"
                size="sm"
                variant="ghost"
                aria-label={t("remove")}
                disabled={busy === p.participantId}
                onClick={() =>
                  run(p.participantId, () => EventsService.removeParticipant(eventId, p.participantId))
                }
              />
            </div>
          ))}
        </div>
      )}
    </AvPanel>
  )
}
