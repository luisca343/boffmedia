"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { LoadingState, StatusTag } from "@boffmedia/ui"
import { AdminCrud } from "../_components/ui/av-crud"
import { AvCell, formatAdminDate } from "../_components/ui/av-kit"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { orThrow } from "@/services/http/core"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import { EventForm } from "./forms/EventForm"
import { EventAdminPanel } from "./events/EventAdminPanel"
import { AvFrame } from "../_components/ui/av-frame"
import { EVENT_TAG, RANDOMIZER_TAG, UNKNOWN_TAG, type AvStatus } from "../_components/ui/av-status"
import { naiveToUtc } from "@/lib/timezone-utils"
import type { Event as EventType } from "@boffmedia/shared"
import type { RandomizerConfig } from "@/services/api/boffmedia/randomizer.types"

function useEventsList() {
  const { events, error, isLoading, refetch } = useGetEvents()
  return { data: events as EventType[] | undefined, error, isLoading, refetch }
}

// One listConfigs() indexes the whole table's randomizer column by eventId.
function useRandomizerSummaries() {
  const [summaries, setSummaries] = useState<Map<number, RandomizerConfig> | null>(null)
  const reload = useCallback(async () => {
    try {
      const res = await RandomizerService.listConfigs()
      const configs = res.success ? res.data || [] : []
      setSummaries(new Map(configs.map((c) => [c.eventId, c])))
    } catch {
      // Column degrades to "—"; the per-event panel still works.
      setSummaries(new Map())
    }
  }, [])
  useEffect(() => {
    reload()
  }, [reload])
  return { summaries, reload }
}

const RANDOMIZER_STATUS_KEY: Record<RandomizerConfig["status"], string> = {
  draft: "statusDraft",
  open: "statusOpen",
  closed: "statusClosed",
  published: "statusPublished",
}

/** The launcher cannot resolve this configuration, whatever its status says. */
const RANDOMIZER_BROKEN: AvStatus = { icon: "alert", tone: "warn" }

export function EventsAdmin() {
  const t = useTranslations("admin.events")
  const tr = useTranslations("randomizer.eventPanel")
  const router = useRouter()
  const searchParams = useSearchParams()
  const { events, isLoading } = useGetEvents()
  const { summaries, reload } = useRandomizerSummaries()

  // `randomizer` is the legacy param name; links to it are already in the wild.
  const manageParam = searchParams.get("manage") ?? searchParams.get("randomizer")
  const selectedEvent = manageParam
    ? (events as EventType[]).find((e) => String(e.id) === manageParam)
    : undefined

  const openManage = (e: EventType) => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("randomizer")
    params.set("manage", String(e.id))
    router.replace(`?${params.toString()}`, { scroll: false })
  }

  const closeManage = () => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("manage")
    params.delete("randomizer")
    router.replace(`?${params.toString()}`, { scroll: false })
    // The panel's lifecycle actions may have changed the badge.
    reload()
  }

  const statusLabel = (s: string) =>
    ({ upcoming: t("statusUpcoming"), active: t("statusActive"), completed: t("statusCompleted") })[s] ?? s

  if (manageParam && isLoading) {
    return (
      <AvFrame title={t("title")}>
        <LoadingState size="panel" />
      </AvFrame>
    )
  }

  if (selectedEvent) {
    return <EventAdminPanel event={selectedEvent} onBack={closeManage} />
  }

  return (
    <AdminCrud<EventType>
      title={t("title")}
      summary={(items) => {
        const active = items.filter((e) => e.status === "active").length
        return active > 0 && <span>{t("activeCount", { count: active })}</span>
      }}
      useList={useEventsList}
      FormComponent={EventForm}
      onCreate={async (data: any) => {
        const { gameId, packId, ...rest } = data
        // orThrow: the http helpers return an envelope instead of throwing, so
        // without it a 400 was reported to the admin as "created OK".
        // CRITICAL: Convert naive wall-clock input (from datetime-local) to UTC.
        // The admin enters times in Europe/Madrid timezone. We must convert to UTC
        // before sending to the API to ensure correct storage regardless of server TZ.
        await orThrow(EventsService.createEvent({
          ...rest,
          gameId,
          // The Select yields "" for "no pack"; the column is nullable.
          packId: packId || null,
          icon: data.icon || "",
          banner: data.banner || "",
          // Empty datetime inputs mean "undated", not "invalid" — send null.
          // Convert naive Madrid times to UTC.
          startDate: naiveToUtc(data.startDate || null),
          endDate: naiveToUtc(data.endDate || data.startDate || null),
        }))
      }}
      onUpdate={async (id, data: any) => {
        const { packId, ...rest } = data
        // Convert naive Madrid times to UTC (see onCreate for explanation).
        await orThrow(EventsService.updateEvent(Number(id), {
          ...rest,
          packId: packId || null,
          startDate: naiveToUtc(data.startDate || null),
          endDate: naiveToUtc(data.endDate || null),
        }))
      }}
      onDelete={async (id) => {
        await orThrow(EventsService.deleteEvent(Number(id)))
      }}
      searchFields={["title", "description"]}
      entityName={{ singular: t("singular"), plural: t("plural") }}
      itemName={(e) => e.title}
      filters={[
        {
          key: "status",
          label: t("colStatus"),
          allLabel: t("allStatuses"),
          inline: true,
          options: Object.keys(EVENT_TAG).map((s) => ({ value: s, label: statusLabel(s) })),
          get: (e) => e.status,
        },
      ]}
      viewHref={(e) => `/eventos/${e.id}`}
      columns={[
        { key: "title", label: t("colEvent"), sortable: true, render: (e) => (
          <AvCell image={e.icon} icon="calendar" title={e.title} sub={[e.gameName, e.parentEventName].filter(Boolean).join(" · ")} />
        )},
        { key: "status", label: t("colStatus"), fold: "status", render: (e) => (
          <StatusTag {...(EVENT_TAG[e.status] ?? UNKNOWN_TAG)}>{statusLabel(e.status)}</StatusTag>
        )},
        { key: "randomizer", label: tr("colRandomizer"), render: (e) => {
          const cfg = summaries?.get(Number(e.id))
          if (!cfg) return <span className="text-13 text-txt-dim">{summaries ? t("noRandomizer") : "—"}</span>
          return (
            <StatusTag {...(cfg.launcherResolvable === false ? RANDOMIZER_BROKEN : (RANDOMIZER_TAG[cfg.status] ?? UNKNOWN_TAG))}>
              {tr(RANDOMIZER_STATUS_KEY[cfg.status])}
            </StatusTag>
          )
        }},
        { key: "startDate", label: t("colStart"), sortable: true, sortValue: (e) => (e.startDate ? Date.parse(e.startDate) : 0), render: (e) => (
          <span className="whitespace-nowrap">{formatAdminDate(e.startDate)}</span>
        )},
      ]}
      primaryAction={{ label: t("manage"), onSelect: openManage }}
    />
  )
}
