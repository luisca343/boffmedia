"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, Button, CAPTION, CAPTION_11, Empty, Icon, LoadingState, SectionHeader, Table, cn, toast } from "@boffmedia/ui"
import { RANDOMLOCKE_STATUS, statusBadge } from "@/components/boffmedia/ui/events/status-map"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"

export interface EventConfig {
  id: string
  eventId: number
  gamePlatform: string
  gameTitle: string
  cleanRomSha512: string
  romHint: string | null
  fvxJarSha512: string
  settingsBlobSha512?: string | null
  status: "draft" | "open" | "closed" | "published"
  createdAt: string
}

// Mirrors PublicAssignmentDto. The server sends `displayName` (joined from
// boffMediaUsers), never `participantName`/`outputHash` — expecting those
// leaves the participant column blank on the results table.
export interface ConfigAssignment {
  id: number
  configId: number
  displayName: string
  status: "pending" | "claimed" | "patched" | "verified"
  seed?: number | null
  outputSha512: string | null
  createdAt: string
}

export function RandomlockeSection({ eventId }: { eventId: number }) {
  const t = useTranslations("events.detail")
  const [config, setConfig] = useState<EventConfig | null>(null)
  const [assignments, setAssignments] = useState<ConfigAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadConfig = async () => {
      try {
        setLoading(true)
        setError(null)

        const configResponse = await RandomizerService.getEventConfig(eventId)

        if (!configResponse.success || !("data" in configResponse) || !configResponse.data) {
          // No config for this event — that's OK, just hide the section
          setConfig(null)
          setLoading(false)
          return
        }

        const cfg = configResponse.data as EventConfig
        setConfig(cfg)

        const assignResponse = await RandomizerService.getPublicAssignments(eventId)
        if (assignResponse.success && "data" in assignResponse && assignResponse.data) {
          setAssignments(assignResponse.data as ConfigAssignment[])
        }
      } catch (err) {
        console.error("Failed to load randomlocke config:", err)
        setError(t("randomlockeLoadError"))
      } finally {
        setLoading(false)
      }
    }

    loadConfig()
  }, [eventId, t])

  if (loading) {
    return (
      <section className="mb-8">
        <SectionHeader title={t("randomlockeTitle")} className="mb-4" />
        <LoadingState size="panel" titleAs="p" />
      </section>
    )
  }

  if (!config) {
    return null
  }

  return (
    <section className="mb-8">
      <SectionHeader title={t("randomlockeTitle")} className="mb-4" />

      {error && (
        <div className="border border-solid border-bad bg-panel px-4 py-3 text-14/5 text-bad mb-4">
          {error}
        </div>
      )}

      <RandomlockeConfig config={config} assignments={assignments} />
    </section>
  )
}

function RandomlockeConfig({
  config,
  assignments,
}: {
  config: EventConfig
  assignments: ConfigAssignment[]
}) {
  const t = useTranslations("events.detail")
  const isPublished = config.status === "published"

  const statusTitle = isPublished ? t("randomlockeFinished") : t("randomlockeRunning")

  return (
    <div className="mb-6 border border-solid border-line bg-panel overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-line bg-panel-2">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h3 className="font-mono text-12 font-semibold uppercase text-txt">
            {config.gameTitle} ({config.gamePlatform.toUpperCase()})
          </h3>
          <div className="flex items-center gap-3 shrink-0">
            {assignments.length > 0 && (
              <span className="font-mono text-10 text-txt-dim">
                {t("randomlockeParticipants", { count: assignments.length })}
              </span>
            )}
            <span
              className={cn(
                CAPTION,
                "inline-flex items-center gap-1.5 font-semibold",
                isPublished ? "text-ok" : "text-accent-bright",
              )}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${isPublished ? "bg-ok" : "bg-accent motion-safe:animate-pulse"}`}
              />
              {statusTitle}
            </span>
          </div>
        </div>
        {config.romHint && (
          <p className="font-body text-11 text-txt-muted">{config.romHint}</p>
        )}
      </div>

      {/* Status table or published results */}
      {isPublished ? (
        <RandomlockePublishedView config={config} assignments={assignments} />
      ) : (
        <RandomlockeRunningView assignments={assignments} />
      )}
    </div>
  )
}

function RandomlockeRunningView({
  assignments,
}: {
  assignments: ConfigAssignment[]
}) {
  const t = useTranslations("events.detail")

  if (assignments.length === 0) {
    return (
      <Empty size="inline" titleAs="p" icon="users" title={t("randomlockeEmpty")} />
    )
  }

  return (
    <Table
      rowKey={(_, i) => assignments[i].id}
      columns={[
        { key: "player", label: t("randomlockeParticipant"), fold: "title" },
        { key: "status", label: t("randomlockeStatus"), fold: "status" },
      ]}
      rows={assignments.map((a) => ({
        player: <span className="text-txt">{a.displayName}</span>,
        status: <StatusBadge status={a.status} />,
      }))}
    />
  )
}

function RandomlockePublishedView({
  config,
  assignments,
}: {
  config: EventConfig
  assignments: ConfigAssignment[]
}) {
  const t = useTranslations("events.detail")
  const [downloadingSettings, setDownloadingSettings] = useState(false)

  if (assignments.length === 0) {
    return (
      <Empty size="inline" titleAs="p" icon="users" title={t("randomlockeEmpty")} />
    )
  }

  const handleDownloadSettings = async () => {
    try {
      setDownloadingSettings(true)
      const blob = await RandomizerService.downloadConfigSettings(config.eventId)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `settings-${config.id}.rnqs`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("randomlockeDownloadError"))
    } finally {
      setDownloadingSettings(false)
    }
  }

  return (
    <div>
      <Table
        rowKey={(_, i) => assignments[i].id}
        columns={[
          { key: "player", label: t("randomlockeParticipant"), fold: "title" },
          { key: "seed", label: t("randomlockeSeed"), fold: "value" },
          { key: "output", label: t("randomlockeOutput"), fold: "meta" },
          { key: "log", label: t("randomlockeLog"), fold: "status" },
        ]}
        rows={assignments.map((a) => ({
          player: <span className="text-txt">{a.displayName}</span>,
          seed: (
            <span className="font-mono text-txt-muted">
              {a.seed !== undefined && a.seed !== null ? (
                <CopyableText text={String(a.seed)} />
              ) : (
                <span className="text-txt-dim">—</span>
              )}
            </span>
          ),
          output: (
            <span className="font-mono text-12 text-txt-muted">
              {a.outputSha512 ? (
                <CopyableText text={a.outputSha512.substring(0, 16)} full={a.outputSha512} />
              ) : (
                <span className="text-txt-dim">—</span>
              )}
            </span>
          ),
          log: <LogDownloadButton eventId={config.eventId} assignmentId={String(a.id)} />,
        }))}
      />

      {/* Verification section */}
      <div className="px-4 py-4 border-t border-line bg-panel-2">
        <details className="group">
          <summary className={cn(CAPTION_11, "flex cursor-pointer items-center gap-2 font-semibold text-txt-muted focus-ring")}>
            <span className="transition-transform group-open:rotate-90">›</span>
            {t("randomlockeVerifyTitle")}
          </summary>

          <div className="mt-3 space-y-2 font-body text-12 text-txt-muted">
            <p>{t("randomlockeVerifyHint")}</p>

            <div className="bg-panel p-3 rounded border border-line-2 font-mono text-11 overflow-x-auto">
              <span className="block mb-1 text-txt-dim">{t("randomlockeVerifyCommand")}</span>
              <code className="text-ok whitespace-nowrap block">
                java --enable-preview -Xmx4096m -jar fvx.jar cli -i clean.rom -o out.rom -s
                settings.rnqs --seed [seed] -l
              </code>
            </div>

            {config.settingsBlobSha512 && (
              <div className="pt-2">
                <Button
                  size="sm"
                  variant="default"
                  icon="download"
                  disabled={downloadingSettings}
                  onClick={handleDownloadSettings}
                >
                  {t("randomlockeSettings")}
                </Button>
              </div>
            )}
          </div>
        </details>
      </div>
    </div>
  )
}

function StatusBadge({
  status,
}: {
  status: "pending" | "claimed" | "patched" | "verified"
}) {
  const t = useTranslations("events.detail")

  const labels: Record<typeof status, string> = {
    pending: t("randomlockeStatusPending"),
    claimed: t("randomlockeStatusClaimed"),
    patched: t("randomlockeStatusPatched"),
    verified: t("randomlockeStatusVerified"),
  }

  return (
    <Badge {...statusBadge(RANDOMLOCKE_STATUS[status])}>
      {status === "verified" && <Icon name="check" size={12} aria-hidden />}
      {labels[status]}
    </Badge>
  )
}

function CopyableText({ text, full }: { text: string; full?: string }) {
  const t = useTranslations("events.detail")
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    const toCopy = full || text
    navigator.clipboard.writeText(toCopy)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="focus-ring inline-flex min-h-6 items-center gap-1 border-0 bg-transparent p-0 font-mono text-inherit cursor-pointer hover:text-accent-bright transition-colors"
      title={copied ? t("randomlockeCopied") : full ? `${t("randomlockeCopy")}: ${full}` : t("randomlockeCopy")}
    >
      {text}
      {copied ? (
        <span className="text-ok">✓</span>
      ) : (
        <Icon name="copy" size={11} className="text-txt-dim" />
      )}
    </button>
  )
}

function LogDownloadButton({
  eventId,
  assignmentId,
}: {
  eventId: number
  assignmentId: string
}) {
  const t = useTranslations("events.detail")
  const [loading, setLoading] = useState(false)

  const handleDownload = async () => {
    try {
      setLoading(true)
      const blob = await RandomizerService.downloadPublicLog(eventId, assignmentId)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `log-${assignmentId}.txt`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("randomlockeDownloadError"))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      size="sm"
      variant="default"
      icon="download"
      disabled={loading}
      onClick={handleDownload}
    >
      {t("randomlockeDownload")}
    </Button>
  )
}
