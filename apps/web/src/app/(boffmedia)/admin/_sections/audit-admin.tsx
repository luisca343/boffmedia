"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, Button, Empty, ErrorState, LoadingState, Select, Table } from "@boffmedia/ui"
import { AvSectionHead, formatAdminDate } from "../_components/ui/av-kit"
import { apiAuthedAutoGET } from "@/services/boffAPI"

/**
 * The wire shape of one `boffmedia_audit` row.
 *
 * Declared here rather than imported: the API's own `BoffMediaAuditRow` is a
 * Drizzle `$inferSelect` over the table, so it is a database type, not a
 * contract — and it is not exported from `@boffmedia/shared` at all. The first
 * version of this file imported it from there anyway and did not compile.
 */
interface AuditRow {
  id: number
  subjectType: string
  subjectId: number
  /** Dotted action, e.g. `event.status`, `match.amend`. */
  action: string
  /** null for system jobs, which act with no Boffmedia account. */
  actorUserId: number | null
  meta: Record<string, unknown> | null
  at: string
}

interface AuditLogsResponse {
  data: AuditRow[]
  total: number
}

const SUBJECT_TYPES = {
  EVENT: 'EVENT',
  TOURNAMENT: 'TOURNAMENT',
  PARTICIPANT: 'PARTICIPANT',
  MATCH: 'MATCH',
  REPORT: 'REPORT',
  CONTENT: 'CONTENT',
  USER: 'USER',
} as const;

export function AuditAdmin() {
  const t = useTranslations("admin.audit")
  const [logs, setLogs] = useState<AuditRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<{ subjectType?: string }>({})
  const [offset, setOffset] = useState(0)
  const limit = 50

  const loadLogs = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        ...(filter.subjectType && { subjectType: filter.subjectType }),
      })
      // GET, not POST: the controller declares `@Get('logs')`. The first
      // version posted to it, so the viewer could never have loaded a row.
      const response = await apiAuthedAutoGET<AuditLogsResponse>(
        `/boffmedia/audit/logs?${params}`,
      )
      setLogs(response.data?.data ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [filter, offset])

  if (isLoading && logs.length === 0) {
    return (
      <div>
        <AvSectionHead title={t("title")} description={t("desc")} />
        <LoadingState size="panel" />
      </div>
    )
  }

  if (error) {
    return (
      <div>
        <AvSectionHead title={t("title")} description={t("desc")} />
        <ErrorState
          size="panel"
          title={t("loadFailed")}
          description={error}
        />
      </div>
    )
  }

  if (logs.length === 0) {
    return (
      <div>
        <AvSectionHead title={t("title")} description={t("desc")} />
        <Empty size="panel"
          icon="clock"
          title={t("emptyTitle")}
          description={t("emptyLead")}
        />
      </div>
    )
  }

  return (
    <div>
      <AvSectionHead title={t("title")} description={t("desc")} />

      {/* Filter controls */}
      <div className="mb-6 flex flex-wrap gap-3">
        <div className="w-full sm:w-auto sm:min-w-[14rem]">
          <Select
            size="sm"
            label={t("filterSubjectType")}
            labelPosition="inside"
            value={filter.subjectType ?? ""}
            onChange={(value) => {
              setFilter({ subjectType: value || undefined })
              setOffset(0)
            }}
            options={[
              { value: "", label: t("filterSubjectAll") },
              ...Object.entries(SUBJECT_TYPES).map(([key, value]) => ({ value, label: key })),
            ]}
          />
        </div>
      </div>

      {/* Audit logs table */}
      <Table
        dense
        rowKey={(_, index) => logs[index].id}
        columns={[
          { key: "time", label: t("colTime"), fold: "meta" },
          { key: "action", label: t("colAction"), fold: "title" },
          { key: "subject", label: t("colSubject"), fold: "meta" },
          { key: "actor", label: t("colActor"), fold: "meta" },
          { key: "meta", label: t("colMetadata"), fold: "meta" },
        ]}
        rows={logs.map((log) => ({
          time: <span className="font-mono text-12 text-txt-muted">{formatAdminDate(log.at)}</span>,
          action: <span className="font-mono">{log.action}</span>,
          subject: (
            <span className="inline-flex items-center gap-2">
              <Badge tone="neutral">{log.subjectType}</Badge>
              <span className="text-txt-muted">#{log.subjectId}</span>
            </span>
          ),
          actor: log.actorUserId ? (
            <span className="text-txt">User #{log.actorUserId}</span>
          ) : (
            <span className="italic text-txt-muted">{t("noActor")}</span>
          ),
          meta: (
            <span className="block max-w-xs truncate font-mono text-12 text-txt-muted">
              {log.meta ? JSON.stringify(log.meta) : "—"}
            </span>
          ),
        }))}
      />

      {/* Pagination */}
      <div className="mt-6 flex items-center justify-between">
        <p className="text-14 text-txt-muted">
          {t("pagination", {
            from: String(offset + 1),
            to: String(offset + logs.length),
            total: logs.length,
          })}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setOffset(Math.max(0, offset - limit))}
            disabled={offset === 0}
          >
← Prev
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setOffset(offset + limit)}
            disabled={logs.length < limit}
          >
Next →
          </Button>
        </div>
      </div>
    </div>
  )
}
