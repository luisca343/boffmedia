"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { StatusTag } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import { EventConfigForm } from "./EventConfigForm"
import { LifecycleActions } from "./LifecycleActions"
import type { RandomizerConfig, RandomizerRom } from "@/services/api/boffmedia/randomizer.types"

const ISSUE_KEY: Record<string, string> = {
  "no-pack": "issueNoPack",
  "event-not-active": "issueEventNotActive",
  "config-not-open": "issueConfigNotOpen",
}

interface ConfigSummaryCardProps {
  config: RandomizerConfig
  onChanged: () => void
}

export function ConfigSummaryCard({ config, onChanged }: ConfigSummaryCardProps) {
  const t = useTranslations("randomizer.eventPanel")
  const [roms, setRoms] = useState<RandomizerRom[]>([])

  useEffect(() => {
    RandomizerService.listRoms()
      .then((res) => setRoms(res.success ? res.data || [] : []))
      .catch(() => setRoms([]))
  }, [])

  const notSet = t("summary.notSet")
  const romName =
    roms.find((r) => r.id === config.romId)?.name || config.romHint || notSet
  const truncated = (hash?: string | null) => (hash ? `${hash.slice(0, 16)}…` : notSet)

  const facts: { label: string; value: string; mono?: boolean }[] = [
    { label: t("summary.pack"), value: config.packId || notSet, mono: true },
    { label: t("summary.rom"), value: romName },
    { label: t("summary.platform"), value: config.gamePlatform.toUpperCase(), mono: true },
    { label: t("summary.gameTitle"), value: config.gameTitle },
    { label: t("summary.settingsHash"), value: truncated(config.settingsBlobSha512), mono: true },
    { label: t("summary.romHash"), value: truncated(config.cleanRomSha512), mono: true },
  ]

  return (
    <div className="grid min-w-0 gap-5">
      {config.launcherResolvable === true && <StatusTag icon="check" className="whitespace-normal leading-snug">{t("resolvableOk")}</StatusTag>}
      {config.launcherResolvable === false && (
        <StatusTag icon="alert" tone="warn" className="whitespace-normal leading-snug">
          {t(ISSUE_KEY[config.resolutionIssue ?? ""] ?? "issueNoPack")}
        </StatusTag>
      )}

      <dl className="grid gap-x-6 gap-y-3.5 [grid-template-columns:repeat(auto-fill,minmax(13rem,1fr))]">
        {facts.map((fact) => (
          <div key={fact.label} className="min-w-0 font-body">
            <dt className="text-13 text-txt-muted">{fact.label}</dt>
            <dd className={cn("mt-0.5 truncate text-txt", fact.mono ? "font-mono text-13" : "text-14")} title={fact.value}>
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>

      {config.status === "draft" && (
        <EventConfigForm config={config} eventId={config.eventId} onSaved={onChanged} />
      )}

      <LifecycleActions config={config} onChanged={onChanged} />
    </div>
  )
}
