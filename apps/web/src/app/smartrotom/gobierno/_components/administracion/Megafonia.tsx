"use client"

import { useEffect, useMemo, useRef, useState } from "react"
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
import { Button, Empty, LoadError, SelectField, Skeleton, TextField, AreaField, Why } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { MCText, MC_STYLE_CODES, MC_SWATCHES } from "../admin/MCText"

// The 16 game colours as literal swatch fills: Minecraft §-code data, not Boletín tokens.
const MC_HEX: Record<string, string> = {
  "0": "#000000",
  "1": "#0000AA",
  "2": "#00AA00",
  "3": "#00AAAA",
  "4": "#AA0000",
  "5": "#AA00AA",
  "6": "#FFAA00",
  "7": "#AAAAAA",
  "8": "#555555",
  "9": "#5555FF",
  a: "#55FF55",
  b: "#55FFFF",
  c: "#FF5555",
  d: "#FF55FF",
  e: "#FFFF55",
  f: "#FFFFFF",
}
const LIGHT_SWATCH = new Set(["6", "7", "3", "a", "b", "d", "e", "f"])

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
  const lockText = useLockText()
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
    setMsgError(null)
    send.mutate({ speaker: voice, text: msg.trim() })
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
          <section aria-label={t("composeLabel")}>
            <div className="kick">{t("compose")}</div>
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
              <AreaField label={t("message")} value={msg} onChange={setMsg} placeholder={t("messagePlaceholder")} error={msgError} />
              <div>
                <span className="lbl">{t("preview")}</span>
                <p style={{ marginTop: 6 }}>
                  {current?.format ? <MCText format={current.format} /> : <span className="mut">{t("previewDefault")}</span>}
                  <span>: {msg || <span className="mut">…</span>}</span>
                </p>
              </div>
            </div>
            <div className="hstack" style={{ flexWrap: "wrap", marginTop: 18 }}>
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
                      <span className="mono mut" style={{ fontSize: 12 }}>
                        {t("historyMeta", { id: h.id, when: format.dateTime(new Date(h.createdAt), { dateStyle: "medium", timeStyle: "short" }), by: h.by.username })}
                      </span>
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
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(36px, 1fr))", gap: 4 }}>
          {MC_SWATCHES.map(([c]) => (
            <button
              key={c}
              type="button"
              aria-label={t("swatch", { code: c })}
              onClick={() => insert(c)}
              style={{ background: MC_HEX[c], color: LIGHT_SWATCH.has(c) ? "#000" : "#fff", height: 32, border: "1px solid rgba(0,0,0,.25)", textAlign: "center" }}
              className="mono"
            >
              <span aria-hidden="true">{c}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="fld">
        <span className="lbl">{t("styles")}</span>
        <div className="hstack" style={{ flexWrap: "wrap", gap: 6 }}>
          {MC_STYLE_CODES.map(([c]) => (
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
