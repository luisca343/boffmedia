"use client"

import { useCallback, useEffect, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import {
  copyToClipboard,
  Empty,
  ErrorState,
  Icon,
  type IconName,
  LoadingState,
  Select,
  Table,
  TONE_STYLE,
  toast,
  type Tone,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { apiAuthedAutoGET } from "@/services/boffAPI"
import { UsersService } from "@/services/api/boffmedia/usersService"
import { AvFrame, AvSidePanel, AvToolbar } from "../_components/ui/av-frame"
import { AvAction } from "../_components/ui/av-kit"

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

/** The values of the API's `subject_type` column. */
const SUBJECT_TYPES = ["event", "tournament", "participant", "match", "report", "content", "user", "tool"]

/**
 * The actions the API writes today, each with its sentence under
 * `admin.audit.action`. One it adds later still shows, under its own code.
 * Red is for what took something from a person.
 */
const ACTIONS: Record<string, { key: string; icon: IconName; tone?: Tone }> = {
  "event.status": { key: "eventStatus", icon: "calendar" },
  "event.reopen": { key: "eventReopen", icon: "refresh" },
  amend: { key: "matchAmend", icon: "edit" },
  "report.dismiss": { key: "reportDismiss", icon: "check" },
  "content.hide": { key: "contentHide", icon: "eyeOff" },
  "content.unhide": { key: "contentUnhide", icon: "eye" },
  "moderation.warning": { key: "userWarning", icon: "alert" },
  "moderation.content_ban": { key: "userBan", icon: "gavel", tone: "bad" },
  "user.password_change": { key: "passwordChange", icon: "key" },
  "user.password_reset": { key: "passwordReset", icon: "key" },
  "user.sessions_revoked": { key: "sessionsRevoked", icon: "logout" },
  "user.erased": { key: "userErased", icon: "trash", tone: "bad" },
  "tool.access": { key: "toolAccess", icon: "sliders" },
}

const LIMIT = 50

export function AuditAdmin() {
  const t = useTranslations("admin.audit")
  const tType = useTranslations("admin.moderation.type")
  const tEvent = useTranslations("admin.events.panel.status")
  const tTool = useTranslations("admin.toolAccess.states")
  const format = useFormatter()
  const [logs, setLogs] = useState<AuditRow[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [subjectType, setSubjectType] = useState("")
  const [offset, setOffset] = useState(0)
  const [names, setNames] = useState<Map<number, string>>(new Map())
  const [open, setOpen] = useState<AuditRow | null>(null)

  const loadLogs = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const params = new URLSearchParams({
        limit: String(LIMIT),
        offset: String(offset),
        ...(subjectType && { subjectType }),
      })
      // GET, not POST: the controller declares `@Get('logs')`. The first
      // version posted to it, so the viewer could never have loaded a row.
      const response = await apiAuthedAutoGET<AuditLogsResponse>(
        `/boffmedia/audit/logs?${params}`,
      )
      if (!response.success) {
        setError(response.userMessage ?? t("loadFailedLead"))
        return
      }
      setLogs(response.data?.data ?? [])
      setTotal(response.data?.total ?? 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsLoading(false)
    }
  }, [offset, subjectType, t])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  // The log only carries account numbers. Without this list they still read as
  // "Cuenta 12", so a failure here is not worth an error.
  useEffect(() => {
    UsersService.getUsers(2000)
      .then((res) => setNames(new Map((res.data?.users ?? []).map((user) => [user.id, user.username]))))
      .catch(() => {})
  }, [])

  const accountOf = (id: number) => names.get(id) ?? t("account", { id })
  const actorOf = (log: AuditRow) => (log.actorUserId ? accountOf(log.actorUserId) : t("noActor"))
  const actionOf = (log: AuditRow) => {
    const known = ACTIONS[log.action]
    return { label: known ? t(`action.${known.key}`) : log.action, icon: known?.icon ?? "history", tone: known?.tone }
  }
  const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : null)

  const subjectOf = (log: AuditRow) => {
    if (log.subjectType === "user") return log.subjectId ? accountOf(log.subjectId) : t("noAccount")
    // Tool ids are words and content ids may be: the numeric column cannot hold
    // them, so the API puts the real one in `meta`.
    const toolId = text(log.meta?.toolId)
    if (log.subjectType === "tool" && toolId) return `${t("subject.tool")} · ${toolId}`
    const contentType = text(log.meta?.contentType)
    const contentId = text(log.meta?.contentId)
    if (contentType && contentId && tType.has(contentType)) return t("numbered", { name: tType(contentType), id: contentId })
    return t("numbered", {
      name: SUBJECT_TYPES.includes(log.subjectType) ? t(`subject.${log.subjectType}`) : log.subjectType,
      id: String(log.subjectId),
    })
  }

  /** The parts of `meta` worth reading; all of it is below, as it came. */
  const detailsOf = (log: AuditRow): [string, string][] => {
    const meta = log.meta ?? {}
    const change = (from: unknown, to: unknown, name: typeof tEvent | typeof tTool): string | null => {
      const [a, b] = [text(from), text(to)]
      if (!a || !b) return null
      const say = (value: string) => (name.has(value as never) ? name(value as never) : value)
      return `${say(a)} → ${say(b)}`
    }
    const expiresAt = text(meta.expiresAt)
    const rows: [string, string | null][] = [
      [t("state"), change(meta.from, meta.to, tEvent)],
      [t("visibility"), change(meta.previousState, meta.newState, tTool)],
      [t("reason"), log.action === "user.sessions_revoked" ? null : text(meta.reason)],
      [t("until"), expiresAt && stamp(expiresAt)],
      [t("reportsClosed"), text(meta.reportsClosed)],
    ]
    return rows.filter((row): row is [string, string] => Boolean(row[1]))
  }

  const stamp = (iso: string, seconds = false) => {
    const date = new Date(iso)
    const withYear = seconds || date.getFullYear() !== new Date().getFullYear()
    return format.dateTime(date, {
      day: "numeric",
      month: "short",
      year: withYear ? "numeric" : undefined,
      hour: "2-digit",
      minute: "2-digit",
      second: seconds ? "2-digit" : undefined,
    })
  }

  const raw = open ? JSON.stringify({ action: open.action, subjectType: open.subjectType, subjectId: open.subjectId, ...open.meta }, null, 2) : ""
  const copyRaw = async () => {
    try {
      await copyToClipboard(raw)
      toast({ tone: "ok", title: t("copied") })
    } catch {
      toast({ tone: "bad", title: t("copyFailed") })
    }
  }

  const goTo = (next: number) => {
    setOffset(next)
    setOpen(null)
  }

  return (
    <AvFrame
      title={t("title")}
      meta={!error && !(isLoading && logs.length === 0) && <span>{t(subjectType ? "countFiltered" : "count", { count: total })}</span>}
      side={
        <AvSidePanel
          key={open?.id}
          open={open !== null}
          onClose={() => setOpen(null)}
          title={open && <span className="normal-case">{actionOf(open).label}</span>}
          description={open && stamp(open.at, true)}
        >
          {open && (
            <>
              <dl className="m-0 font-body text-14">
                {[[t("colActor"), actorOf(open)], [t("colSubject"), subjectOf(open)], ...detailsOf(open)].map(([label, value]) => (
                  <div key={label} className="flex gap-4 border-b border-solid border-line py-2.5 last:border-b-0">
                    <dt className="w-[6.25rem] shrink-0 text-txt-muted">{label}</dt>
                    <dd className="m-0 min-w-0 flex-1 break-words text-txt">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mb-2 mt-5 flex items-center justify-between gap-3">
                <h4 className="font-display text-16 font-bold not-italic normal-case leading-tight text-txt">{t("raw")}</h4>
                <AvAction name="copy" aria-label={t("copyRaw")} onClick={() => void copyRaw()} />
              </div>
              <pre className="m-0 mb-5 whitespace-pre-wrap break-words border border-solid border-line bg-base px-4 py-3 font-mono text-13 leading-relaxed text-txt-soft">
                {raw}
              </pre>
            </>
          )}
        </AvSidePanel>
      }
      footer={
        !error && total > 0 && (
          <>
            <span className="font-body text-13 text-txt-muted">
              {t("pagination", { from: offset + 1, to: offset + logs.length, total })}
            </span>
            <span className="ml-auto flex items-center gap-1 font-body text-13 text-txt-muted">
              <AvAction
                name="chevronLeft"
                aria-label={t("prev")}
                disabled={isLoading || offset === 0}
                onClick={() => goTo(Math.max(0, offset - LIMIT))}
              />
              {t("page", { page: Math.floor(offset / LIMIT) + 1, pages: Math.ceil(total / LIMIT) })}
              <AvAction
                name="chevronRight"
                aria-label={t("next")}
                disabled={isLoading || offset + LIMIT >= total}
                onClick={() => goTo(offset + LIMIT)}
              />
            </span>
          </>
        )
      }
    >
      <AvToolbar>
        <Select
          label={t("filterSubjectType")}
          labelPosition="inside"
          value={subjectType}
          onChange={(value) => {
            setSubjectType(value)
            goTo(0)
          }}
          className="w-auto"
          options={[
            { value: "", label: t("filterSubjectAll") },
            ...SUBJECT_TYPES.map((value) => ({ value, label: t(`subject.${value}`) })),
          ]}
        />
      </AvToolbar>

      {error ? (
        <ErrorState size="panel" title={t("loadFailed")} description={error} onRetry={() => void loadLogs()} />
      ) : isLoading && logs.length === 0 ? (
        <LoadingState size="panel" />
      ) : logs.length === 0 ? (
        <Empty size="panel" icon="clock" title={t("emptyTitle")} description={t(subjectType ? "emptyFilteredLead" : "emptyLead")} />
      ) : (
        <Table
          dense
          foldBelow="lg"
          rowKey={(_, index) => logs[index].id}
          isCurrent={(_, index) => logs[index].id === open?.id}
          columns={[
            { key: "action", label: t("colAction"), width: "34%", fold: "title" },
            { key: "subject", label: t("colSubject"), fold: "meta" },
            { key: "actor", label: t("colActor"), fold: "meta" },
            { key: "time", label: t("colTime"), className: "whitespace-nowrap", fold: "meta" },
          ]}
          rows={logs.map((log) => {
            const { label, icon, tone } = actionOf(log)
            return {
              action: (
                <button
                  type="button"
                  aria-expanded={log.id === open?.id}
                  onClick={() => setOpen(log.id === open?.id ? null : log)}
                  className="focus-ring flex min-h-9 w-full cursor-pointer items-center gap-3 text-left font-body text-14 font-semibold text-txt hover:underline"
                >
                  <Icon name={icon} size={17} aria-hidden className={cn("shrink-0", tone ? TONE_STYLE[tone].fg : "text-txt-muted")} />
                  <span className="min-w-0 break-words">{label}</span>
                </button>
              ),
              subject: <span className="break-words text-txt-muted">{subjectOf(log)}</span>,
              actor: <span className={cn("break-words", log.actorUserId ? "text-txt" : "text-txt-muted")}>{actorOf(log)}</span>,
              time: <span className="text-txt-muted">{stamp(log.at)}</span>,
            }
          })}
        />
      )}
    </AvFrame>
  )
}
