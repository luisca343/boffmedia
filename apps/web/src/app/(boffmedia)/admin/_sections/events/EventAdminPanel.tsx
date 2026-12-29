"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { ConfirmDialog, Seg, StatusTag, Tabs } from "@boffmedia/ui"
import { AvFrame, AvGroup } from "../../_components/ui/av-frame"
import { AvAlert, AvViewLink } from "../../_components/ui/av-kit"
import { EVENT_TAG, UNKNOWN_TAG } from "../../_components/ui/av-status"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { ApiError } from "@/services/http/core"
import { useApiError } from "@/hooks/useApiError"
import { EventRandomizerPanel } from "./randomizer/EventRandomizerPanel"
import { ParticipantsPanel } from "./ParticipantsPanel"
import { EventInvitesPanel } from "./EventInvitesPanel"
import type { Event as EventType } from "@boffmedia/shared"

type EventStatus = "upcoming" | "active" | "completed"
type Tab = "config" | "participants" | "invites"

export function EventAdminPanel({ event, onBack }: { event: EventType; onBack: () => void }) {
  const t = useTranslations("admin.events.panel")
  const apiError = useApiError()
  const eventId = Number(event.id)
  const [status, setStatus] = useState<EventStatus>(event.status as EventStatus)
  const [tab, setTab] = useState<Tab>("config")
  const [busy, setBusy] = useState<EventStatus | null>(null)
  const [pendingMove, setPendingMove] = useState<EventStatus | null>(null)
  const [error, setError] = useState<string | null>(null)

  // The lifecycle runs forward; going back is a real but deliberate action, so
  // it asks first and sends `reopen`. The server still refuses a reopen while a
  // non-draft randomizer config is attached — this only saves a round trip on
  // the accidental click.
  const RANK: Record<EventStatus, number> = { upcoming: 0, active: 1, completed: 2 }

  const move = (next: EventStatus) =>
    RANK[next] < RANK[status] ? setPendingMove(next) : run(next)

  const run = async (next: EventStatus) => {
    const backwards = RANK[next] < RANK[status]
    setPendingMove(null)
    setBusy(next)
    setError(null)
    try {
      const res = await EventsService.setEventStatus(eventId, next, backwards)
      // Render the server's user-facing text, never its machine `error` code.
      if (!res.success) setError(apiError(new ApiError(res), t("statusFailed")))
      else setStatus(next)
    } catch (e) {
      setError(apiError(e, t("statusFailed")))
    } finally {
      setBusy(null)
    }
  }

  return (
    <AvFrame
      view={tab}
      back={{ label: t("backToList"), onClick: onBack }}
      title={event.title}
      meta={<StatusTag {...(EVENT_TAG[status] ?? UNKNOWN_TAG)}>{t(`status.${status}`)}</StatusTag>}
      actions={<AvViewLink href={`/eventos/${event.id}`} label={t("viewPage")} />}
      tabs={
        <Tabs
          value={tab}
          onChange={(next) => setTab(next as Tab)}
          tabs={[
            { value: "config", label: t("tabConfig") },
            { value: "participants", label: t("tabParticipants") },
            { value: "invites", label: t("tabInvites") },
          ]}
        />
      }
    >
      {tab === "config" && (
        <div className="max-w-[60rem]">
          <AvGroup title={t("lifecycle")} description={t("lifecycleDesc")}>
            <Seg
              className="mt-3"
              size="md"
              voice="quiet"
              aria-label={t("lifecycle")}
              value={status}
              onChange={(next) => next !== status && move(next as EventStatus)}
              options={(["upcoming", "active", "completed"] as EventStatus[]).map((s) => ({
                value: s,
                label: t(`status.${s}`),
                disabled: busy !== null,
              }))}
            />
            {error && (
              <AvAlert tone="bad" className="mt-3">
                {error}
              </AvAlert>
            )}
          </AvGroup>

          {/* Opening a randomizer config requires an active event — it no longer
              activates one as a side effect, so say so before the attempt fails. */}
          <EventRandomizerPanel event={event} notice={status !== "active" ? t("notActiveNotice") : undefined} />
        </div>
      )}
      {tab === "participants" && <ParticipantsPanel eventId={eventId} />}
      {tab === "invites" && (
        <EventInvitesPanel eventId={eventId} isPrivate={event.visibility === "private"} />
      )}

      <ConfirmDialog
        open={pendingMove != null}
        title={t("reopenTitle")}
        body={pendingMove ? t("reopenConfirm", { from: t(`status.${status}`), to: t(`status.${pendingMove}`) }) : null}
        confirmLabel={t("reopenCta")}
        busy={busy != null}
        onConfirm={() => pendingMove && run(pendingMove)}
        onClose={() => setPendingMove(null)}
      />
    </AvFrame>
  )
}
