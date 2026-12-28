"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Empty, Field, Input, LoadingState, StatusTag, Table } from "@boffmedia/ui"
import { AvAction, AvAlert, AvRowActions, formatAdminDate } from "../../_components/ui/av-kit"
import { EventsService, type EventInvite } from "@/services/api/boffmedia/eventsService"

export function EventInvitesPanel({
  eventId,
  isPrivate,
}: {
  eventId: number
  isPrivate: boolean
}) {
  const t = useTranslations("admin.events.invites")
  const [rows, setRows] = useState<EventInvite[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [maxUses, setMaxUses] = useState("1")
  const [expiresAt, setExpiresAt] = useState("")
  const [creating, setCreating] = useState(false)
  const [busyCode, setBusyCode] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await EventsService.getEventInvites(eventId)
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

  const create = async () => {
    setCreating(true)
    setError(null)
    try {
      const res = await EventsService.createEventInvite(
        eventId,
        Math.max(1, Number(maxUses) || 1),
        expiresAt ? new Date(expiresAt).toISOString() : undefined,
      )
      // `error` is the machine code (CONFLICT, BAD_REQUEST); only
      // `userMessage` is meant to be read. And a failed mutation changed
      // nothing, so re-listing after one just hid the failure.
      if (!res.success) setError(res.userMessage ?? t("actionError"))
      else await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setCreating(false)
    }
  }

  const revoke = async (code: string) => {
    setBusyCode(code)
    setError(null)
    try {
      const res = await EventsService.revokeEventInvite(code)
      // `error` is the machine code (CONFLICT, BAD_REQUEST); only
      // `userMessage` is meant to be read. And a failed mutation changed
      // nothing, so re-listing after one just hid the failure.
      if (!res.success) setError(res.userMessage ?? t("actionError"))
      else await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusyCode(null)
    }
  }

  const isLive = (i: EventInvite) =>
    !i.revoked && i.uses < i.maxUses && (!i.expiresAt || new Date(i.expiresAt) > new Date())

  return (
    <>
      <p className="mb-3 max-w-[70ch] font-body text-13 text-txt-muted">{isPrivate ? t("desc") : t("publicNotice")}</p>
      {error && <AvAlert tone="bad" className="mb-3">{error}</AvAlert>}

      <div className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-2.5">
        <Field label={t("maxUsesLabel")}>
          <Input
            type="number"
            min={1}
            title={t("maxUsesHint")}
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            className="w-[8rem]"
          />
        </Field>
        <Field label={t("expiresLabel")}>
          <Input
            type="datetime-local"
            title={t("expiresHint")}
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-[14rem]"
          />
        </Field>
        <Button variant="pri" icon="plus" loading={creating} onClick={create}>
          {t("create")}
        </Button>
      </div>

      {rows === null ? (
        <LoadingState size="panel" />
      ) : rows.length === 0 ? (
        <Empty size="panel" icon="link" title={t("empty")} />
      ) : (
        <Table
          dense
          foldBelow="lg"
          rowKey={(row) => String(row.id)}
          columns={[
            { key: "code", label: t("colCode"), width: "34%", fold: "title" },
            { key: "state", label: t("colState"), className: "whitespace-nowrap", fold: "status" },
            { key: "uses", label: t("colUses"), className: "whitespace-nowrap", fold: "meta" },
            { key: "expires", label: t("colExpires"), className: "whitespace-nowrap", fold: "meta" },
            { key: "actions", label: t("revoke"), srOnly: true, align: "right", fold: "value" },
          ]}
          rows={rows.map((i) => ({
            id: i.code,
            code: <code className="break-all font-mono text-14">{i.code}</code>,
            state: isLive(i) ? (
              <StatusTag icon="check" tone="ok">{t("live")}</StatusTag>
            ) : (
              <StatusTag icon="x">{t("spent")}</StatusTag>
            ),
            uses: t("uses", { used: i.uses, max: i.maxUses }),
            expires: i.expiresAt ? formatAdminDate(i.expiresAt, { time: true }) : t("neverExpires"),
            actions: (
              <AvRowActions>
                <AvAction name="copy" aria-label={t("copy")} onClick={() => navigator.clipboard?.writeText(i.code)} />
                <AvAction
                  name="trash"
                  aria-label={t("revoke")}
                  disabled={i.revoked || busyCode === i.code}
                  onClick={() => revoke(i.code)}
                />
              </AvRowActions>
            ),
          }))}
        />
      )}
    </>
  )
}
