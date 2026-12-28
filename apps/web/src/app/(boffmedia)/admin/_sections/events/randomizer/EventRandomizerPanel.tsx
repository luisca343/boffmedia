"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Empty, LoadingState, Seg, StatusTag } from "@boffmedia/ui"
import { AvGroup } from "../../../_components/ui/av-frame"
import { RANDOMIZER_TAG, UNKNOWN_TAG } from "../../../_components/ui/av-status"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import { EventConfigForm } from "./EventConfigForm"
import { ConfigSummaryCard } from "./ConfigSummaryCard"
import { AssignmentsPanel } from "./AssignmentsPanel"
import type { RandomizerConfig } from "@/services/api/boffmedia/randomizer.types"
import type { Event as EventType } from "@boffmedia/shared"

const STATUS_KEY: Record<RandomizerConfig["status"], string> = {
  draft: "statusDraft",
  open: "statusOpen",
  closed: "statusClosed",
  published: "statusPublished",
}

interface EventRandomizerPanelProps {
  event: EventType
  /** Something to know before configuring it, e.g. that the event is not active. */
  notice?: string
}

export function EventRandomizerPanel({ event, notice }: EventRandomizerPanelProps) {
  const t = useTranslations("randomizer.eventPanel")
  const te = useTranslations("admin.events.panel")
  const eventId = Number(event.id)
  const [config, setConfig] = useState<RandomizerConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<"setup" | "assignments">("setup")
  // Most events are not randomlockes, so the config form is opt-in. Mounting it
  // eagerly presents a full setup form for a module the event is never going to
  // have.
  const [adding, setAdding] = useState(false)

  const loadConfig = useCallback(async () => {
    setLoading(true)
    try {
      const res = await RandomizerService.getAdminEventConfig(eventId)
      const next = res.success && res.data ? res.data : null
      setConfig(next)
      // After a delete the assignments tab has nothing to point at, and the
      // form must fold back into the CTA rather than reappear pre-opened.
      if (!next) {
        setTab("setup")
        setAdding(false)
      }
    } catch {
      setConfig(null)
      setTab("setup")
      setAdding(false)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    loadConfig()
  }, [loadConfig])

  return (
    <AvGroup
      title={t("colRandomizer")}
      description={te("randomizerSectionDesc")}
      action={
        config && (
          <StatusTag {...(RANDOMIZER_TAG[config.status] ?? UNKNOWN_TAG)}>{t(STATUS_KEY[config.status])}</StatusTag>
        )
      }
    >
      {notice && (
        <StatusTag icon="alert" tone="warn" className="mt-3 whitespace-normal leading-snug">
          {notice}
        </StatusTag>
      )}

      {/* Two views only make sense once the event actually has a randomizer. */}
      {config && (
        <Seg
          className="mt-4"
          size="md"
          voice="quiet"
          aria-label={t("colRandomizer")}
          value={tab}
          onChange={(next) => setTab(next as "setup" | "assignments")}
          options={[
            { value: "setup", label: t("tabSetup") },
            { value: "assignments", label: t("tabAssignments") },
          ]}
        />
      )}

      <div className="mt-4">
        {loading ? (
          <LoadingState size="panel" title={t("loading")} />
        ) : !config && !adding ? (
          <Empty size="panel" icon="dice" title={t("empty.title")} description={t("empty.lead")}>
            <Button variant="pri" icon="plus" onClick={() => setAdding(true)}>
              {t("empty.add")}
            </Button>
          </Empty>
        ) : tab === "setup" ? (
          config ? (
            <ConfigSummaryCard config={config} onChanged={loadConfig} />
          ) : (
            <EventConfigForm eventId={eventId} onSaved={loadConfig} onCancel={() => setAdding(false)} />
          )
        ) : (
          config && <AssignmentsPanel configId={config.id} />
        )}
      </div>
    </AvGroup>
  )
}
