"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useAddBitacora, useBitacora, useOficiales, useServicio, useSetServicio } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { BitacoraEntry, Oficial } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { RANK_KEY, badgeOf } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { isReserved } from "../../_utils/personRef"
import { AreaField, Button, Dot, Empty, Head, LoadError, LoadMore, Seg, Skeleton, Tag, Why, type Tone } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"

const TONES = ["info", "ok", "warn", "danger"] as const
const TONE_TAG: Record<BitacoraEntry["tone"], Tone> = { info: "live", ok: "ok", warn: "pend", danger: "bad" }
const NOTE_MAX = 500
const PAGE = 30

/**
 * Despacho › Servicio: who is on duty and the bitácora. An officer enters or leaves duty with one
 * button (no shifts, no planning, no handover note), sees who is on duty with the «En línea» dot and who
 * is not, and writes what they saw with a tone; every line is signed by their badge. Both writes are
 * locked below Agente (and offline) with the reason printed beside the control.
 */
export function Servicio() {
  const t = useTranslations("boletin.despacho.servicio")
  const tr = useTranslations("boletin.ranks")
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me, uuid } = useGobMe()
  const duty = useServicio()
  const officers = useOficiales()
  const setDuty = useSetServicio()
  const [dutyError, setDutyError] = useState<string | null>(null)

  const byUuid = useMemo(() => new Map((officers.data ?? []).map((o) => [o.uuid, o])), [officers.data])
  const onDuty = useMemo(() => [...(duty.data?.officers ?? [])].sort((a, b) => Date.parse(a.since) - Date.parse(b.since)), [duty.data])
  const offDuty = useMemo(() => {
    const on = new Set(onDuty.map((d) => d.officer.uuid))
    return (officers.data ?? []).filter((o) => !on.has(o.uuid)).sort((a, b) => a.username.localeCompare(b.username))
  }, [onDuty, officers.data])
  const meOn = Boolean(uuid) && onDuty.some((d) => d.officer.uuid === uuid)

  const lock = gate(me, "bitacora", { offline: shell.offline, money: true })
  const lockWhy = lockText(lock)
  const open = (id: string) => router.push(`${hrefOf("registro")}?id=${encodeURIComponent(id)}`)
  const post = (o: Oficial | undefined) => (o ? t("post", { rank: tr(o.rank ? RANK_KEY[o.rank.role] : "agente"), badge: badgeOf(o.userId, o.rank?.prefix ?? "G") }) : t("noPost"))

  const toggle = async () => {
    setDutyError(null)
    try {
      await setDuty.mutateAsync(!meOn)
      shell.flash(meOn ? t("flash.left") : t("flash.entered"))
    } catch (e) {
      setDutyError(userMessageFrom(e, t("dutyFailed")))
    }
  }

  const sub = duty.data ? t("sub", { count: duty.data.count }) : t("subLoading")

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="top">
        <div className="gb-grow">
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{sub}</p>
        </div>
        <div className="inline-flex flex-col items-end gap-1">
          <Button icon="clock" loading={setDuty.isPending} disabled={lock.off || !duty.data} aria-describedby={lockWhy ? "gb-sv-why" : undefined} onClick={() => void toggle()}>
            {meOn ? t("leave") : t("enter")}
          </Button>
          {lockWhy && <Why id="gb-sv-why">{lockWhy}</Why>}
          {dutyError && (
            <span className="err" role="alert">
              {dutyError}
            </span>
          )}
        </div>
      </header>
      <div className="page scroll" style={{ paddingTop: 0 }}>
        <div className="in grid items-start gap-8 grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gbq-phone:grid-cols-1">
          <section aria-label={t("rosterLabel")} className="min-w-0">
            {duty.isLoading || officers.isLoading ? (
              <Skeleton />
            ) : duty.isError || officers.isError ? (
              <LoadError onRetry={() => void Promise.all([duty.refetch(), officers.refetch()])} onBack={() => router.push(GOBIERNO_ROOT)} />
            ) : (
              <>
                <div className="kick">{t("onDutyKicker", { count: onDuty.length })}</div>
                {onDuty.length === 0 ? (
                  <Empty title={t("nobodyTitle")} body={t("nobodyBody")} />
                ) : (
                  onDuty.map((d) => (
                    <Person
                      key={d.officer.uuid}
                      name={d.officer.username}
                      line={`${post(byUuid.get(d.officer.uuid))} · ${t("since", { time: format.dateTime(new Date(d.since), { hour: "2-digit", minute: "2-digit" }) })}`}
                      online={d.online}
                      onOpen={() => open(d.officer.uuid)}
                    />
                  ))
                )}
                <div className="kick" style={{ marginTop: 22 }}>
                  {t("offDutyKicker", { count: offDuty.length })}
                </div>
                {offDuty.length === 0 ? (
                  <p className="mut" style={{ padding: "10px 0" }}>
                    {t("allOn")}
                  </p>
                ) : (
                  offDuty.map((o) => <Person key={o.uuid} name={o.username} line={post(o)} online={null} onOpen={() => open(o.uuid)} />)
                )}
              </>
            )}
          </section>
          <Bitacora lockOff={lock.off} lockWhy={lockWhy} onOpen={open} />
        </div>
      </div>
    </div>
  )
}

/** One officer: head, name (a link to their civic card), rank and badge, and the «En línea» dot when the roster knows it. */
function Person({ name, line, online, onOpen }: { name: string; line: string; online: boolean | null; onOpen: () => void }) {
  const t = useTranslations("boletin.despacho.servicio")
  return (
    <div className="line" style={{ gridTemplateColumns: "32px minmax(0, 1fr) auto" }}>
      <Head name={name} size={32} />
      <span className="ell">
        <button type="button" className="plink gb-b" onClick={onOpen}>
          {name}
        </button>
        <br />
        <span className="mut" style={{ fontSize: 12.5 }}>
          {line}
        </span>
      </span>
      {online !== null && (
        <span className="hstack mut" style={{ gap: 6, fontSize: 13 }}>
          <Dot on={online} />
          {online ? t("online") : t("offline")}
        </span>
      )}
    </div>
  )
}

/** The composer (text, tone, «Anotar») above the newest-first list. The server signs each line with the session's officer. */
function Bitacora({ lockOff, lockWhy, onOpen }: { lockOff: boolean; lockWhy: string | null; onOpen: (uuid: string) => void }) {
  const t = useTranslations("boletin.despacho.servicio.bitacora")
  const tn = useTranslations("boletin.despacho.servicio.tones")
  const format = useFormatter()
  const shell = useShell()
  const entries = useBitacora()
  const add = useAddBitacora()
  const [text, setText] = useState("")
  const [tone, setTone] = useState<string>("info")
  const [textError, setTextError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pages, setPages] = useState(1)

  const sorted = useMemo(() => [...(entries.data ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [entries.data])
  const shown = sorted.slice(0, PAGE * pages)

  const submit = async () => {
    setError(null)
    const body = text.trim()
    if (!body) {
      setTextError(t("empty"))
      return
    }
    setTextError(null)
    try {
      await add.mutateAsync({ text: body, tone })
      setText("")
      shell.flash(t("flash"))
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <section aria-label={t("label")} className="min-w-0">
      <div className="border-b-2 border-[var(--i)] pb-4">
        <div className="hstack">
          <span className="kick gb-grow">{t("composerKicker")}</span>
          <span className="mut" style={{ fontSize: 12 }}>
            {t("signed")}
          </span>
        </div>
        <div style={{ marginTop: 8 }}>
          <AreaField
            label={t("noteLabel")}
            value={text}
            onChange={(v) => {
              setText(v)
              setTextError(null)
            }}
            maxLength={NOTE_MAX}
            placeholder={t("notePlaceholder")}
            error={textError}
            disabled={lockOff}
          />
        </div>
        <div className="hstack" style={{ marginTop: 8, flexWrap: "wrap" }}>
          <Seg label={t("toneLabel")} options={TONES.map((id) => ({ id, label: tn(id), disabled: lockOff }))} value={tone} onChange={setTone} />
          <span className="gb-grow" />
          <Button tone="pri" size="sm" loading={add.isPending} disabled={lockOff} aria-describedby={lockWhy ? "gb-bit-why" : undefined} onClick={() => void submit()}>
            {t("send")}
          </Button>
        </div>
        {lockWhy && (
          <div style={{ marginTop: 6 }}>
            <Why id="gb-bit-why">{lockWhy}</Why>
          </div>
        )}
        {error && (
          <span className="err" role="alert" style={{ display: "block", marginTop: 6 }}>
            {error}
          </span>
        )}
      </div>

      {entries.isLoading ? (
        <Skeleton />
      ) : entries.isError ? (
        <LoadError onRetry={() => void entries.refetch()} />
      ) : sorted.length === 0 ? (
        <Empty title={t("emptyTitle")} body={t("emptyBody")} />
      ) : (
        <>
          <div role="list">
            {shown.map((e) => (
              <div key={e.id} className="log" role="listitem">
                <span className="wn">{format.dateTime(new Date(e.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                <span className="hstack" style={{ gap: 8, alignItems: "flex-start" }}>
                  {isReserved(e.officer) ? (
                    <span className="gb-b">{t("reserved")}</span>
                  ) : (
                    <button type="button" className="plink gb-b" onClick={() => onOpen(e.officer.uuid)}>
                      {e.officer.username}
                    </button>
                  )}
                </span>
                <span>
                  <Tag tone={TONE_TAG[e.tone] ?? "live"}>{tn(e.tone)}</Tag>
                  <span style={{ display: "block", marginTop: 4, overflowWrap: "anywhere" }}>{e.text}</span>
                </span>
              </div>
            ))}
          </div>
          {shown.length < sorted.length && <LoadMore count={PAGE} onClick={() => setPages((p) => p + 1)} />}
        </>
      )}
    </section>
  )
}
