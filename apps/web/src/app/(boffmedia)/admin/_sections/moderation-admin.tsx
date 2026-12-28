"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import {
  Banner,
  Button,
  Checkbox,
  Empty,
  Field,
  Icon,
  type IconName,
  Input,
  LoadingState,
  Menu,
  Modal,
  PackListItem,
  Select,
  StatusTag,
  toast,
} from "@boffmedia/ui"

import {
  ModerationService,
  type ModerationQueueItem,
  type ModerationQueueSort,
  type ReportableContentType,
} from "@/services/api/boffmedia/moderationService"
import { cn } from "@/lib/utils"
import { AvFrame } from "../_components/ui/av-frame"
import { AvAction, AvStateIcon } from "../_components/ui/av-kit"
import { useStepUp } from "../_components/hooks/useStepUp"
import { useTwoPane } from "../_components/hooks/useTwoPane"

const PAGE = 20

const CONTENT_TYPES: ReportableContentType[] = [
  "forum_thread",
  "forum_post",
  "rooker_post",
  "user_profile",
]

/** The queue can hold types the filter does not offer, hence the open record. */
const TYPE_ICON: Record<string, IconName> = {
  forum_thread: "list",
  forum_post: "message",
  rooker_post: "atSign",
  chat_message: "message",
  user_profile: "user",
  starbank_movement: "swap",
}

type Decision = "dismiss" | "hide" | "unhide" | "sanction"

const keyOf = (item: ModerationQueueItem) => `${item.contentType}:${item.contentId}`

const HEADING = "font-display font-bold not-italic normal-case leading-tight text-txt"

/**
 * The report queue and the item being reviewed.
 *
 * Sorted by report count by default rather than by age: a chronological list
 * surfaces the oldest complaint, and the oldest complaint is rarely the one
 * still hurting people. The author's record sits beside the content for the same
 * reason — the second offence only reads as a second offence if you can see the
 * first without leaving the page.
 */
export function ModerationAdmin() {
  const t = useTranslations("admin.moderation")
  const format = useFormatter()
  const twoPane = useTwoPane()
  // Only the sanction asks for a fresh code. Hiding and dismissing are one item
  // and one click to undo; a content ban stops a person participating.
  const { requestStepUp, stepUpDialog } = useStepUp()

  const [items, setItems] = useState<ModerationQueueItem[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [sort, setSort] = useState<ModerationQueueSort>("reports")
  const [contentType, setContentType] = useState<ReportableContentType | "">("")
  const [status, setStatus] = useState<"open" | "actioned" | "dismissed">("open")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [picked, setPicked] = useState<string | null>(null)
  const [reason, setReason] = useState("")
  const [reasonMissing, setReasonMissing] = useState(false)
  const reasonRef = useRef<HTMLInputElement>(null)
  const [sanctioning, setSanctioning] = useState(false)
  const [banDays, setBanDays] = useState("7")
  const [permanent, setPermanent] = useState(false)
  const [busy, setBusy] = useState<Decision | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await ModerationService.queue({
        status,
        sort,
        contentType: contentType || undefined,
        limit: PAGE,
        offset,
      })
      if (!response.success) {
        setError(response.userMessage ?? t("loadFailed"))
        return
      }
      setItems(response.data?.items ?? [])
      setTotal(response.data?.total ?? 0)
    } catch {
      setError(t("loadFailed"))
    } finally {
      setLoading(false)
    }
  }, [status, sort, contentType, offset, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const opened = items.find((item) => keyOf(item) === picked)
  // With room for both, the top of the queue is already open: it is the next one.
  const current = loading || error ? null : (opened ?? (twoPane ? items[0] : undefined) ?? null)
  const currentKey = current && keyOf(current)

  // A reason belongs to one decision: it never carries over to the next item.
  useEffect(() => {
    setReason("")
    setReasonMissing(false)
  }, [currentKey])

  const act = async (kind: Decision, item: ModerationQueueItem) => {
    const text = reason.trim()
    setBusy(kind)
    try {
      if (kind === "sanction") {
        // The step-up prompt comes AFTER the reason is typed: asking for a code
        // first and then discovering the form is incomplete trains people to
        // keep the authenticator open.
        const token = await requestStepUp()
        if (!token) return
        const res = await ModerationService.sanction(
          {
            contentType: item.contentType,
            contentId: item.contentId,
            kind: "content_ban",
            reason: text,
            days: permanent ? undefined : Number(banDays) || 7,
          },
          token,
        )
        if (!res.success) {
          toast({ tone: "bad", title: t("actionFailed"), msg: res.userMessage ?? undefined })
          return
        }
      } else {
        const call =
          kind === "dismiss"
            ? ModerationService.dismiss
            : kind === "hide"
              ? ModerationService.hide
              : ModerationService.unhide
        const res = await call(item.contentType, item.contentId, text)
        if (!res.success) {
          toast({ tone: "bad", title: t("actionFailed"), msg: res.userMessage ?? undefined })
          return
        }
      }
      toast({ tone: "ok", title: t(`done.${kind}`) })
      setSanctioning(false)
      setPicked(null)
      setReason("")
      await reload()
    } catch {
      toast({ tone: "bad", title: t("actionFailed") })
    } finally {
      setBusy(null)
    }
  }

  /** Every decision takes a reason: it is what the audit row carries, and it is
   *  the only thing a later reader has to understand the call. */
  const decide = (kind: Decision, item: ModerationQueueItem) => {
    if (!reason.trim()) {
      setReasonMissing(true)
      reasonRef.current?.focus()
      return
    }
    if (kind === "sanction") {
      setBanDays("7")
      setPermanent(false)
      setSanctioning(true)
      return
    }
    void act(kind, item)
  }

  const ago = (iso: string) => format.relativeTime(new Date(iso), new Date())
  const stamp = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  const authorOf = (item: ModerationQueueItem) =>
    item.author.username ?? item.author.uuid ?? t("unknownAuthor")
  const nameOf = (item: ModerationQueueItem) => t(`by.${item.contentType}`, { author: authorOf(item) })

  // Only the queue as a whole has an oldest: a page of it would name another one.
  const oldest =
    status === "open" && items.length > 0 && items.length === total
      ? items.reduce((min, item) => (item.firstReportedAt < min ? item.firstReportedAt : min), items[0].firstReportedAt)
      : null

  const filterBy = (apply: () => void) => {
    setOffset(0)
    setPicked(null)
    apply()
  }

  const split = twoPane && !error && (loading || items.length > 0)
  const listCount = t(`count.${status}`, { count: total })

  const facts = current && (
    <>
      <StatusTag icon="flag" tone={current.reportCount > 2 ? "bad" : "neutral"}>
        {t("reportsCount", { count: current.reportCount })}
      </StatusTag>
      {current.hidden && <StatusTag icon="eyeOff">{t("hiddenFlag")}</StatusTag>}
      {!current.contentExists && <StatusTag icon="trash">{t("goneFlag")}</StatusTag>}
      {current.contentCreatedAt && <span>{t("createdAt", { date: stamp(current.contentCreatedAt) })}</span>}
      <span>{t("lastReportedAt", { date: stamp(current.lastReportedAt) })}</span>
    </>
  )

  const list = (
    <section
      aria-label={t("queueTitle")}
      className={cn(
        "flex min-h-0 min-w-0 flex-col",
        split ? "w-[22.5rem] shrink-0 border-r border-solid border-line" : "flex-1",
      )}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-solid border-line px-4 py-2.5">
        <Select
          aria-label={t("filterStatus")}
          value={status}
          onChange={(value) => filterBy(() => setStatus(value as typeof status))}
          className="w-auto"
          options={[
            { value: "open", label: t("status.open") },
            { value: "actioned", label: t("status.actioned") },
            { value: "dismissed", label: t("status.dismissed") },
          ]}
        />
        <Select
          aria-label={t("filterSort")}
          value={sort}
          onChange={(value) => filterBy(() => setSort(value as ModerationQueueSort))}
          className="w-auto"
          options={[
            { value: "reports", label: t("sort.reports") },
            { value: "oldest", label: t("sort.oldest") },
            { value: "newest", label: t("sort.newest") },
          ]}
        />
        <span className="ml-auto">
          <Menu
            align="end"
            items={(["", ...CONTENT_TYPES] as const).map((value) => ({
              label: t(value ? `type.${value}` : "type.all"),
              checked: contentType === value,
              onSelect: () => filterBy(() => setContentType(value)),
            }))}
            trigger={
              <AvAction
                name="filter"
                className={cn(contentType && "text-accent-bright")}
                aria-label={t("filterTypeNow", { type: t(contentType ? `type.${contentType}` : "type.all") })}
              />
            }
          />
        </span>
      </div>

      <div className="bm-scroll min-h-0 flex-1 overflow-y-auto">
        {error ? (
          <Banner tone="bad" className="m-4" title={error}>
            <Button size="sm" icon="refresh" className="mt-2" onClick={() => void reload()}>
              {t("retry")}
            </Button>
          </Banner>
        ) : loading ? (
          <LoadingState size="panel" />
        ) : items.length === 0 ? (
          <Empty size="panel" icon="check" title={t("emptyTitle")} description={t("emptyLead")} />
        ) : (
          items.map((item) => (
            <PackListItem
              key={keyOf(item)}
              selected={keyOf(item) === currentKey}
              onClick={() => setPicked(keyOf(item))}
              media={<Icon name={TYPE_ICON[item.contentType] ?? "flag"} size={18} />}
              name={item.excerpt || t("noExcerpt")}
              meta={`${nameOf(item)} · ${ago(item.firstReportedAt)}`}
              trailing={
                <>
                  {item.hidden && <AvStateIcon icon="eyeOff" label={t("hiddenFlag")} />}
                  {!item.contentExists && <AvStateIcon icon="trash" label={t("goneFlag")} />}
                  <StatusTag icon="flag" tone={item.reportCount > 2 ? "bad" : "neutral"}>
                    <span aria-hidden>{item.reportCount}</span>
                    <span className="sr-only">{t("reportsCount", { count: item.reportCount })}</span>
                  </StatusTag>
                </>
              }
            />
          ))
        )}
      </div>

      {total > PAGE && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-solid border-line px-4 py-2 font-body text-13 text-txt-muted">
          <span>{t("pageOf", { from: offset + 1, to: Math.min(offset + PAGE, total), total })}</span>
          <span className="flex gap-0.5">
            <AvAction
              name="chevronLeft"
              aria-label={t("prev")}
              disabled={offset === 0}
              onClick={() => setOffset((value) => Math.max(0, value - PAGE))}
            />
            <AvAction
              name="chevronRight"
              aria-label={t("next")}
              disabled={offset + PAGE >= total}
              onClick={() => setOffset((value) => value + PAGE)}
            />
          </span>
        </div>
      )}
    </section>
  )

  return (
    <AvFrame
      flush
      title={!twoPane && current ? <span className="normal-case">{nameOf(current)}</span> : t("title")}
      back={!twoPane && current ? { label: listCount, onClick: () => setPicked(null) } : undefined}
      meta={
        !twoPane && current ? (
          facts
        ) : (
          <>
            {!error && !(loading && items.length === 0) && <span>{listCount}</span>}
            {oldest && <span>{t("oldest", { time: ago(oldest) })}</span>}
          </>
        )
      }
    >
      {stepUpDialog}

      {(twoPane || !current) && list}

      {current && (
        <section aria-label={nameOf(current)} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="bm-scroll min-h-0 flex-1 overflow-y-auto px-7 py-5 max-md:px-4 max-md:py-4">
            {twoPane && (
              <header className="mb-5">
                <h3 className={cn(HEADING, "break-words text-22")}>{nameOf(current)}</h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-body text-13 text-txt-muted">
                  {facts}
                </div>
              </header>
            )}

            <blockquote className="m-0 whitespace-pre-wrap break-words border border-solid border-line bg-panel px-[1.125rem] py-4 font-body text-16 leading-relaxed text-txt">
              {current.excerpt || <span className="text-txt-dim">{t("noExcerpt")}</span>}
            </blockquote>

            <div className="mt-6 grid gap-x-9 gap-y-6 md:grid-cols-2">
              <div>
                <h4 className={cn(HEADING, "mb-2 text-18")}>{t("reasons")}</h4>
                <ul className="m-0 grid list-none gap-1.5 p-0 font-body text-14 text-txt">
                  {current.reasons.map((r) => (
                    <li key={r}>{t(`reason.${r}`)}</li>
                  ))}
                </ul>
              </div>
              {/* A first offence and a fifth need different answers, and going to
                  look it up is the step that never happens. */}
              <div>
                <h4 className={cn(HEADING, "mb-2 text-18")}>{t("history")}</h4>
                <ul className="m-0 grid list-none gap-1.5 p-0 font-body text-14 text-txt">
                  <li>{t("authorTotal", { count: current.author.totalReports })}</li>
                  <li>{t("authorActioned", { count: current.author.actionedReports })}</li>
                  {current.author.sanctions > 0 && (
                    <li>
                      <StatusTag icon="alert" tone="warn">
                        {t("authorSanctions", { count: current.author.sanctions })}
                      </StatusTag>
                    </li>
                  )}
                  {current.author.contentBanned && (
                    <li>
                      <StatusTag icon="gavel" tone="bad">{t("bannedFlag")}</StatusTag>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-start gap-3.5 border-t border-solid border-line bg-panel px-7 py-4 max-md:flex-col max-md:items-stretch max-md:gap-2.5 max-md:px-4 max-md:py-3">
            <Field
              label={t("reasonLabel")}
              hint={t("reasonHint")}
              error={reasonMissing ? t("reasonRequired") : undefined}
              className="min-w-0 flex-1"
            >
              <Input
                ref={reasonRef}
                maxLength={200}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                  setReasonMissing(false)
                }}
              />
            </Field>
            <div className="flex shrink-0 gap-2 md:mt-[1.125rem]">
              <Button disabled={busy !== null} loading={busy === "dismiss"} onClick={() => decide("dismiss", current)}>
                {t("dismiss")}
              </Button>
              <Button
                variant="danger"
                icon="gavel"
                className="max-md:[&_svg]:hidden"
                disabled={busy !== null}
                onClick={() => decide("sanction", current)}
              >
                {t("sanction")}
              </Button>
              {current.hidden ? (
                <Button
                  variant="pri"
                  icon="eye"
                  className="max-md:flex-1"
                  disabled={busy !== null}
                  loading={busy === "unhide"}
                  onClick={() => decide("unhide", current)}
                >
                  {t("unhide")}
                </Button>
              ) : (
                <Button
                  variant="pri"
                  icon="eyeOff"
                  className="max-md:flex-1"
                  disabled={busy !== null || !current.contentExists}
                  loading={busy === "hide"}
                  onClick={() => decide("hide", current)}
                >
                  {t("hide")}
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      <Modal
        open={sanctioning && current !== null}
        onClose={() => setSanctioning(false)}
        title={current ? t("sanctionTitle", { author: authorOf(current) }) : ""}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setSanctioning(false)} disabled={busy !== null}>
              {t("cancel")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy !== null}
              onClick={() => current && void act("sanction", current)}
            >
              {busy === "sanction" ? t("working") : t("sanction")}
            </Button>
          </div>
        }
      >
        <div className="grid gap-3">
          <Field label={t("banDays")} hint={t("banDaysHint")}>
            <Input
              type="number"
              min={1}
              max={3650}
              value={banDays}
              disabled={permanent}
              onChange={(e) => setBanDays(e.target.value)}
            />
          </Field>
          <Checkbox checked={permanent} onChange={setPermanent} label={t("banPermanent")} />
        </div>
      </Modal>
    </AvFrame>
  )
}
