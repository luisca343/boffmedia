"use client"

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useGetArceuSpeak } from "@/hooks/_main/useGetArceuSpeak"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import { SmartrotomService } from "@/services/api/smartrotom/smartrotomService"
import { userMessageFrom } from "@/services/boffAPI"
import { useMegafonia } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { Button, Dialog, Empty, LoadError, SelectField, Skeleton, TextField, AreaField, Why } from "../boletin"
import { citizenLock, useShell } from "../shell/ShellContext"
import { useAdminLockText } from "../admin/adminApi"
import { MCText, MC_COLORS, MC_COLOR_CODES, MC_STYLE_CODES, isLightColor } from "../admin/MCText"

/**
 * The most a message may carry. The server (SendMegafoniaDto.text) states no limit, so this is the
 * canvas's own: the game chat line wraps badly beyond it.
 */
const MEG_MAX = 120

/**
 * Administración › Megafonía: one message to the in-game global chat, spoken by a voice (a named chat
 * prefix), and the history of what was sent. The sender is the signed-in admin, taken by the server
 * from the session; there is no audience, placement or duration to pick.
 */
export function Megafonia() {
  const t = useTranslations("boletin.admin.megafonia")
  const router = useRouter()
  const format = useFormatter()
  const shell = useShell()
  const lockText = useAdminLockText()
  const qc = useQueryClient()
  const { me } = useGobMe()
  const { speakers, isLoading: speakersLoading, error: speakersError, refetch: refetchSpeakers } = useGetArceuSpeak()
  const history = useMegafonia()
  const [voice, setVoice] = useState("")
  const [msg, setMsg] = useState("")
  const [msgError, setMsgError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (!voice && speakers?.length) setVoice(speakers[0].value)
  }, [speakers, voice])

  const send = useMutation({
    mutationFn: (b: { speaker: string; text: string }) => GobiernoService.sendMegafonia(b),
    onSuccess: () => {
      ;[["gob", "megafonia"], ["gob", "auditoria"]].forEach((queryKey) => qc.invalidateQueries({ queryKey }))
      shell.flash(t("sent"))
      setMsg("")
    },
    onError: (e: unknown) => shell.flash(userMessageFrom(e, t("sendFailed"))),
  })

  const lock = citizenLock(me, { offline: shell.offline, money: true })
  const why = lockText(lock)
  const current = speakers?.find((s) => s.value === voice)
  const sorted = useMemo(() => [...(history.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [history.data])

  const submit = () => {
    if (!msg.trim()) {
      setMsgError(t("messageRequired"))
      return
    }
    if (msg.trim().length > MEG_MAX) {
      setMsgError(t("messageTooLong", { max: MEG_MAX }))
      return
    }
    setMsgError(null)
    const text = msg.trim()
    // Reaches everyone online and cannot be taken back: show the exact line and ask first.
    shell.openDialog((close) => <ConfirmSend format={current?.format} voiceName={current?.name ?? voice} text={text} onOk={() => send.mutate({ speaker: voice, text })} onClose={close} />)
  }

  const repeat = (speaker: string, text: string) => {
    if (speakers?.some((s) => s.value === speaker)) setVoice(speaker)
    setMsg(text)
    setMsgError(null)
    shell.flash(t("repeated"))
  }

  return (
    <div className="page scroll">
      <div className="in" style={{ maxWidth: 1240 }}>
        <div className="pghd">
          <div className="gb-grow">
            <h1 className="h1">{t("title")}</h1>
            <p className="sub" style={{ marginTop: 6 }}>
              {t("sub")}
            </p>
          </div>
        </div>

        <div className="cols c21" style={{ marginTop: 22, gap: 28 }}>
          <section aria-labelledby="gb-meg-compose">
            <div className="kick" id="gb-meg-compose">
              {t("compose")}
            </div>
            <div className="vstack" style={{ gap: 16, marginTop: 12 }}>
              {speakersLoading ? (
                <Skeleton />
              ) : speakersError ? (
                <LoadError onRetry={() => void refetchSpeakers()} />
              ) : (
                <div className="hstack" style={{ alignItems: "flex-end", gap: 10 }}>
                  <div className="gb-grow">
                    <SelectField label={t("voice")} value={voice} onChange={setVoice} options={(speakers ?? []).map((s) => ({ value: s.value, label: s.name }))} />
                  </div>
                  <Button size="sm" icon="plus" aria-expanded={creating} onClick={() => setCreating((v) => !v)}>
                    {t("newVoice")}
                  </Button>
                </div>
              )}
              {creating && (
                <VoiceCreator
                  onCreated={async (value) => {
                    await refetchSpeakers()
                    setVoice(value)
                    setCreating(false)
                  }}
                  onClose={() => setCreating(false)}
                />
              )}
              <AreaField label={t("messageCount", { n: msg.length, max: MEG_MAX })} value={msg} onChange={(v) => { setMsg(v); setMsgError(null) }} placeholder={t("messagePlaceholder")} hint={t("messageHint")} error={msgError} />
              <div>
                <span className="lbl">{t("preview")}</span>
                <div className="adm-game" role="group" aria-label={t("previewLabel")} style={{ marginTop: 6 }}>
                  <div className="adm-gchat">
                    {current?.format ? <MCText format={current.format} onDark /> : <span>{current?.name ?? t("previewDefault")}</span>}
                    <span>: {msg || "…"}</span>
                  </div>
                  <div className="adm-ghot" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            </div>
            <div className="hstack" style={{ flexWrap: "wrap", marginTop: 18 }}>
              <span className="hint">{t("reach")}</span>
              <Button tone="pri" icon="megafonia" disabled={lock.off || !voice} loading={send.isPending} onClick={submit}>
                {t("send")}
              </Button>
              {why && <Why>{why}</Why>}
            </div>
          </section>

          <section aria-label={t("historyLabel")}>
            <div className="kick">{t("history")}</div>
            {history.isLoading ? (
              <Skeleton />
            ) : history.isError ? (
              <LoadError onRetry={() => void history.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
            ) : sorted.length === 0 ? (
              <Empty title={t("emptyTitle")} body={t("emptyBody")} />
            ) : (
              <div style={{ marginTop: 6 }}>
                {sorted.map((h) => {
                  const hs = speakers?.find((x) => x.value === h.speaker)
                  return (
                    <div key={h.id} className="line" style={{ display: "block", padding: "10px 0" }}>
                      <div className="hstack" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                        <span className="mono mut" style={{ fontSize: 12 }}>
                          {t("historyMeta", { id: h.id, when: format.dateTime(new Date(h.createdAt), { dateStyle: "medium", timeStyle: "short" }), by: h.by.username })}
                        </span>
                        <Button size="sm" tone="qui" icon="arrow" aria-label={t("repeatLabel", { id: h.id })} onClick={() => repeat(h.speaker, h.text)}>
                          {t("repeat")}
                        </Button>
                      </div>
                      <p style={{ marginTop: 4 }}>
                        {hs?.format ? <MCText format={hs.format} /> : <span className="gb-b">{h.speaker}</span>}
                        <span>: {h.text}</span>
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

/** A new chat voice: a name and its §-formatted prefix, built by inserting colour and style codes at the caret. */
function VoiceCreator({ onCreated, onClose }: { onCreated: (value: string) => Promise<void> | void; onClose: () => void }) {
  const t = useTranslations("boletin.admin.megafonia.creator")
  const shell = useShell()
  const [name, setName] = useState("")
  const [fmt, setFmt] = useState("")
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; fmt?: string }>({})
  const ref = useRef<HTMLInputElement>(null)

  const insert = (code: string) => {
    const el = ref.current
    const pos = el?.selectionStart ?? fmt.length
    setFmt(fmt.slice(0, pos) + "§" + code + fmt.slice(pos))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(pos + 2, pos + 2)
    })
  }

  const create = async () => {
    const next = { name: name.trim() ? undefined : t("nameRequired"), fmt: fmt.trim() ? undefined : t("formatRequired") }
    setErrors(next)
    if (next.name || next.fmt || saving) return
    setSaving(true)
    const value = name.trim().toLowerCase().replace(/\s+/g, "_")
    try {
      const res = await SmartrotomService.postArceuSpeak({ name: name.trim(), value, format: fmt.trim() })
      if (res.success === false || (res.statusCode && res.statusCode >= 400)) throw new Error(res.userMessage ?? t("failed"))
      shell.flash(t("created", { name: name.trim() }))
      await onCreated(value)
    } catch (e) {
      shell.flash(e instanceof Error ? e.message : t("failed"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div role="group" aria-label={t("label")} className="vstack" style={{ gap: 12, border: "1.5px solid var(--i)", padding: 14 }}>
      <TextField label={t("name")} value={name} onChange={setName} placeholder={t("namePlaceholder")} error={errors.name} />
      <div className="fld">
        <label htmlFor="gb-voice-format">{t("format")}</label>
        <input id="gb-voice-format" ref={ref} className="inp mono" value={fmt} placeholder={t("formatPlaceholder")} aria-invalid={errors.fmt ? true : undefined} onChange={(e) => setFmt(e.target.value)} />
        {errors.fmt && (
          <span className="err" role="alert">
            {errors.fmt}
          </span>
        )}
      </div>
      <div className="fld">
        <span className="lbl">{t("colors")}</span>
        <div className="adm-mcgrid">
          {MC_COLOR_CODES.map((c) => (
            <button
              key={c}
              type="button"
              className="adm-mcsw mono"
              data-light={isLightColor(MC_COLORS[c]) ? "" : undefined}
              style={{ "--sw": MC_COLORS[c] } as CSSProperties}
              aria-label={t("swatch", { name: t(`colorNames.${c}`), code: c })}
              onClick={() => insert(c)}
            >
              <span aria-hidden="true">{c}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="fld">
        <span className="lbl">{t("styles")}</span>
        <div className="hstack" style={{ flexWrap: "wrap", gap: 6 }}>
          {MC_STYLE_CODES.map((c) => (
            <Button key={c} size="sm" onClick={() => insert(c)}>
              {t(`style.${c}`)} §{c}
            </Button>
          ))}
        </div>
      </div>
      <p className="hint">
        {t("result")} <MCText format={fmt || undefined} fallback="…" />
      </p>
      <div className="hstack" style={{ flexWrap: "wrap" }}>
        <Button tone="pri" icon="check" loading={saving} onClick={() => void create()}>
          {t("create")}
        </Button>
        <Button tone="qui" onClick={onClose}>
          {t("cancel")}
        </Button>
      </div>
    </div>
  )
}

/** «Enviar a todos»: the exact line as it will appear in the game chat, and the fact that it cannot be taken back. */
function ConfirmSend({ format, voiceName, text, onOk, onClose }: { format: string | undefined; voiceName: string; text: string; onOk: () => void; onClose: () => void }) {
  const t = useTranslations("boletin.admin.megafonia.confirm")
  return (
    <Dialog
      kicker={t("kicker")}
      title={t("title")}
      intro={t("intro")}
      okLabel={t("ok")}
      onOk={() => {
        onOk()
        onClose()
      }}
      onClose={onClose}
    >
      <div className="adm-game" role="group" aria-label={t("lineLabel")}>
        <div className="adm-gchat">
          {format ? <MCText format={format} onDark /> : <span>{voiceName}</span>}
          <span>: {text}</span>
        </div>
      </div>
    </Dialog>
  )
}
