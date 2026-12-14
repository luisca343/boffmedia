"use client"

import { useEffect, useId, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { useQueries } from "@tanstack/react-query"
import { rotomAuthedPOSTOrThrow } from "@/services/boffAPI"
import { useAccount, usePlayerSearch, pbKeys } from "../_hooks/queries"
import { NOTE_MAX, type GiftLine, type PbGarment, type PbLineStatus, type PbPlayer, type PbQuote } from "../_types"
import { fmtMoney } from "../_utils/shop"

export interface GiftSheetProps {
  garment: PbGarment
  /** The gift line being changed; its recipient and note come pre-filled. */
  editing: GiftLine | null
  onConfirm: (gift: GiftLine) => void
  onClose: () => void
}

/**
 * «Regalar»: who gets the garment and what the note says. The garment is paid from the Cesta like any
 * other line; the recipient finds it in their Armario and Recogida. Candidates come from the
 * note-sharing player search, and each one is quoted alone so the sheet can say «Ya la tiene» before
 * the Cesta ever sees the line. The server still decides at checkout.
 */
export function GiftSheet({ garment, editing, onConfirm, onClose }: GiftSheetProps) {
  const t = useTranslations("pullbewear.gift.sheet")
  const { uuid } = useAccount()
  const [text, setText] = useState(editing?.name ?? "")
  const [typed, setTyped] = useState(editing?.name ?? "")
  const [picked, setPicked] = useState<PbPlayer | null>(editing ? { uuid: editing.to, name: editing.name } : null)
  const [note, setNote] = useState(editing?.note ?? "")
  const inputRef = useRef<HTMLInputElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const ids = useId()

  // The search waits for a pause in typing: one call per word, not per key.
  useEffect(() => {
    const timer = window.setTimeout(() => setTyped(text.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [text])

  const search = usePlayerSearch(typed)
  const candidates = typed.length >= 2 ? (search.data ?? []) : []

  const quotes = useQueries({
    queries: candidates.map((c) => ({
      queryKey: [...pbKeys.quote, "gift", uuid ?? "", garment.id, c.uuid] as const,
      queryFn: () => rotomAuthedPOSTOrThrow<PbQuote>("/pullbewear/quote", { lines: [{ garmentId: garment.id, giftTo: c.uuid }] }),
      enabled: Boolean(uuid),
      staleTime: 0,
      retry: false,
    })),
  })
  const statusOf = (index: number): PbLineStatus | "loading" => {
    const q = quotes[index]
    if (!q || q.isPending) return "loading"
    return q.data?.lines[0]?.status ?? "ok"
  }
  const pickedStatus = (() => {
    if (!picked) return null
    const i = candidates.findIndex((c) => c.uuid === picked.uuid)
    return i >= 0 ? statusOf(i) : "ok"
  })()
  const blocked = pickedStatus === "owned" || pickedStatus === "invalid"

  useEffect(() => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    inputRef.current?.focus()
    return () => {
      const opener = openerRef.current
      if (opener && opener.isConnected) opener.focus()
    }
  }, [])

  // Capture phase: Escape closes only this sheet, not the Cesta or the panel behind it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopPropagation()
      onClose()
    }
    document.addEventListener("keydown", onKey, true)
    return () => document.removeEventListener("keydown", onKey, true)
  }, [onClose])

  const confirm = () => {
    if (!picked || blocked || pickedStatus === "loading") return
    onConfirm({ garmentId: garment.id, to: picked.uuid, name: picked.name, note: note.trim() })
  }

  const title = t("title", { name: garment.name })
  return (
    <div className="pb-over mid">
      <button type="button" className="pb-scrim" onClick={onClose} aria-label={t("cancel")} tabIndex={-1} />
      <div className="pb-dlg" role="dialog" aria-modal="true" aria-label={title}>
        <div className="pb-sheet-h">
          <h2 className="pb-h2">{title}</h2>
          <span className="pb-sp" />
          <button type="button" className="pb-ib" onClick={onClose} aria-label={t("cancel")}>
            <svg className="pb-ic" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="pb-dlg-s">
          <label className="pb-lbl" htmlFor={`${ids}-who`}>
            {t("who")}
          </label>
          <input
            id={`${ids}-who`}
            ref={inputRef}
            className="pb-inp"
            type="search"
            autoComplete="off"
            placeholder={t("placeholder")}
            value={text}
            maxLength={32}
            onChange={(e) => {
              setText(e.target.value)
              setPicked(null)
            }}
          />
          <div aria-live="polite">
            {typed.length < 2 ? (
              <p className="pb-dim" style={{ fontSize: 13 }}>
                {t("hint")}
              </p>
            ) : search.isFetching && !search.data ? (
              <p className="pb-dim" style={{ fontSize: 13 }}>
                {t("searching")}
              </p>
            ) : search.isError ? (
              <p className="pb-why" role="alert">
                {t("searchFailed")}
              </p>
            ) : candidates.length === 0 ? (
              <p className="pb-dim" style={{ fontSize: 13 }}>
                {t("none")}
              </p>
            ) : null}
          </div>
          {candidates.length > 0 ? (
            <ul className="pb-cands" aria-label={t("who")}>
              {candidates.map((c, i) => {
                const status = statusOf(i)
                const off = status === "owned" || status === "invalid"
                const on = picked?.uuid === c.uuid
                return (
                  <li key={c.uuid}>
                    <button
                      type="button"
                      className={`pb-cand${on ? " on" : ""}`}
                      aria-pressed={on}
                      disabled={off}
                      onClick={() => {
                        setPicked(c)
                        setText(c.name)
                      }}
                    >
                      <b>{c.name}</b>
                      {status === "owned" ? <span className="pb-mono">{t("owned")}</span> : null}
                      {status === "invalid" ? <span className="pb-mono">{t("invalid")}</span> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}
          <label className="pb-lbl" htmlFor={`${ids}-note`}>
            {t("note.label", { max: NOTE_MAX })}
          </label>
          <textarea
            id={`${ids}-note`}
            className="pb-inp pb-ta"
            value={note}
            maxLength={NOTE_MAX}
            placeholder={t("note.placeholder")}
            onChange={(e) => setNote(e.target.value)}
          />
          <span className="pb-mono" style={{ alignSelf: "flex-end" }} aria-hidden="true">
            {note.length}/{NOTE_MAX}
          </span>
          {pickedStatus === "owned" && picked ? (
            <span className="pb-why" role="alert">
              {t("ownedWarn", { name: picked.name })}
            </span>
          ) : null}
        </div>
        <div className="pb-sheet-f">
          <div className="pb-row">
            <button type="button" className="pb-btn" onClick={onClose}>
              {t("cancel")}
            </button>
            <button type="button" className="pb-btn pri" style={{ flex: 1 }} disabled={!picked || blocked || pickedStatus === "loading"} onClick={confirm}>
              {picked ? t(editing ? "save" : "confirm", { name: picked.name }) : t("pick")}
              {picked ? ` · ${fmtMoney(garment.price)}` : ""}
            </button>
          </div>
          <span className="pb-dim" style={{ fontSize: 12 }}>
            {t("foot")}
          </span>
        </div>
      </div>
    </div>
  )
}
