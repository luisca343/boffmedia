"use client"

import { useCallback, useEffect, useId, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit"
import { ApiError, rotomAuthedPOSTOrThrow } from "@/services/boffAPI"
import type { BidkeaCheckoutResult, BidkeaPiece, BidkeaPlayer, CheckoutBody } from "../_hooks/apiTypes"
import { PLAYER_SEARCH_MIN, bkKeys, useBalance, useBidkeaAccount, usePlayerSearch } from "../_hooks/queries"
import { readAttempt, writeAttempt, type Attempt } from "../_hooks/useCheckout"
import { giftBlockedReason, type GiftRefusal } from "../_utils/buyReasons"
import { nameColour, nameInitial } from "../_utils/initial"
import { fmtMoney } from "../_utils/money"
import { BkIcon } from "./BkIcon"
import { BTN, BTN_PRI, FOCUS, IB, MONO } from "./classes"
import { BK_SCOPE } from "./VerEnGrande"

/** The longest note the server keeps (RF-70). */
export const GIFT_NOTE_MAX = 80
const SEARCH_DELAY_MS = 250

/** A failure that is not about the recipient or the piece: one generic line. */
type GiftFailure = "failed" | "noSession" | "ownAccount"

const INPUT =
  "h-10 w-full rounded-[3px] border-2 border-bk-line bg-bk-bg px-2.5 text-[14px] font-medium text-bk-ink outline-none placeholder:text-bk-dim placeholder:opacity-100 focus:border-bk-ink"

export interface RegalarDialogProps {
  piece: BidkeaPiece
  onClose: () => void
}

/**
 * «Regalar NAME»: pick a player from the existing directory, write an optional note and pay ONE
 * piece for them straight away, without the cesta (D18). The key lifecycle is the cesta's
 * (useCheckout): one key per attempt, kept in its own slot until the outcome is known, so a lost
 * answer retries the same order and never charges twice. Sent: the dialog closes with «Regalo enviado
 * a …» and the balance refetches (RF-68..RF-72). Portaled: viewport media queries, not `bkq-*`.
 */
export function RegalarDialog({ piece, onClose }: RegalarDialogProps) {
  const t = useTranslations("bidkea.regalar")
  const tErr = useTranslations("bidkea.errors")
  const tBuy = useTranslations("bidkea.buy.reasons")
  const qc = useQueryClient()
  const account = useBidkeaAccount()
  const balance = useBalance()
  const listId = useId()

  const [query, setQuery] = useState("")
  const [searched, setSearched] = useState("")
  const [picked, setPicked] = useState<BidkeaPlayer | null>(null)
  const [note, setNote] = useState("")
  const [refused, setRefused] = useState<GiftRefusal | null>(null)
  const [failure, setFailure] = useState<GiftFailure | null>(null)

  // The directory is asked once the typing settles.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearched(query.trim()), SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [query])
  const search = usePlayerSearch(searched)
  const searching = searched.length >= PLAYER_SEARCH_MIN

  const reason = giftBlockedReason({
    recipientUuid: picked?.uuid ?? null,
    selfUuid: account.uuid,
    price: piece.price,
    balance: balance.data,
    refused,
  })
  const price = fmtMoney(piece.price)

  const pick = (player: BidkeaPlayer) => {
    setPicked(player)
    setFailure(null)
    // A refusal was about the previous recipient; a withdrawn piece stays withdrawn.
    setRefused((current) => (current === "gone" ? current : null))
  }

  const run = useCallback(async () => {
    const uuid = account.uuid
    if (!uuid || !picked) return
    setFailure(null)
    const cleanNote = note.trim()
    const sig = `${piece.slug}|${picked.name}|${cleanNote}`
    const stored = readAttempt(uuid, "gift")
    const attempt: Attempt = stored && stored.sig === sig ? stored : { key: crypto.randomUUID(), sig, failures: 0 }
    writeAttempt(uuid, attempt, "gift")

    const body: CheckoutBody = {
      key: attempt.key,
      lines: [{ slug: piece.slug, qty: 1 }],
      gift: { to: picked.name, ...(cleanNote ? { note: cleanNote } : {}) },
    }
    try {
      const paid = await rotomAuthedPOSTOrThrow<BidkeaCheckoutResult>("/bidkea/checkout", body)
      writeAttempt(uuid, null, "gift")
      qc.setQueryData(bkKeys.balance(uuid), paid.balanceAfter)
      void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
      void qc.invalidateQueries({ queryKey: bkKeys.orders(uuid) })
      toast(t("sent", { name: picked.name }), "success")
      onClose()
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined
      const status = error instanceof ApiError ? error.statusCode : 0
      // No answer, or a server error: the charge may have happened. Keep the key for the retry.
      if (!(error instanceof ApiError) || status === 0 || status >= 500) {
        setFailure("failed")
        return
      }
      if (code === "BIDKEA_FAILED" && attempt.failures === 0) {
        writeAttempt(uuid, { ...attempt, failures: 1 }, "gift")
        setFailure("failed")
        return
      }
      writeAttempt(uuid, null, "gift")
      if (code === "BIDKEA_SHORT_BALANCE") {
        // «Te faltan» shows once the balance has refetched; until then, the generic line.
        void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
        setFailure("failed")
      } else if (code === "BIDKEA_PIECE_UNAVAILABLE") {
        setRefused("gone")
        void qc.invalidateQueries({ queryKey: bkKeys.catalogue })
      } else if (code === "BIDKEA_GIFT_UNKNOWN_PLAYER") {
        setRefused("unknown")
      } else if (code === "BIDKEA_GIFT_NO_ACCOUNT") {
        setRefused("noAccount")
      } else if (code === "BIDKEA_GIFT_INVALID" && picked.uuid === uuid) {
        setRefused("self")
      } else if (code === "BIDKEA_NO_ACCOUNT") {
        setFailure("ownAccount")
        void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
      } else if (status === 401 || status === 403) {
        setFailure("noSession")
      } else {
        setFailure("failed")
      }
    }
  }, [account.uuid, picked, note, piece.slug, qc, t, onClose])

  const { submit, isPending: sending } = useGuardedSubmit(run)
  const close = () => {
    if (!sending) onClose()
  }

  let why: string | null = null
  if (reason && reason !== "noRecipient") {
    why = t(`reasons.${reason}`, {
      name: reason === "gone" ? piece.name : (picked?.name ?? ""),
      amount: fmtMoney(Math.max(0, piece.price - (balance.data ?? 0))),
    })
  } else if (failure === "ownAccount") why = tBuy("noAccount")
  else if (failure) why = tErr(failure)

  const players = search.data ?? []

  return (
    <ModalShell
      onClose={close}
      label={t("title", { name: piece.name })}
      scope={BK_SCOPE}
      closeOnEscape={!sending}
      closeOnScrim={!sending}
      scrimClassName="z-[60] flex items-center justify-center bg-bk-scrim p-3 text-[14px] font-medium leading-[1.35]"
      className="flex max-h-full w-[520px] max-w-full flex-col border-2 border-bk-ink bg-bk-paper outline-none"
    >
      <div className="flex h-[52px] flex-none items-center gap-2 border-b-2 border-bk-ink pl-4 pr-2 [@media(max-height:520px)]:h-10">
        <h2 className="min-w-0 flex-1 truncate font-bk text-lg font-extrabold">{t("title", { name: piece.name })}</h2>
        <button type="button" className={IB} onClick={close} disabled={sending} aria-label={t("close")}>
          <BkIcon name="close" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3.5 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:py-2.5">
        <label className="flex flex-col gap-1 text-[13px] font-bold">
          {t("who")}
          <input
            type="search"
            className={INPUT}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
            disabled={sending}
            aria-controls={listId}
          />
        </label>

        <div id={listId} aria-live="polite" className="flex flex-col">
          {!searching ? (
            query.trim().length > 0 ? <span className="text-[13px] text-bk-dim">{t("searchHint")}</span> : null
          ) : search.isPending ? (
            <span aria-busy="true" className="flex items-center gap-2 text-[13px] text-bk-dim">
              <span aria-hidden="true" className="h-3.5 w-3.5 animate-bk-rot rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
              {t("searching")}
            </span>
          ) : search.isError ? (
            <span className="text-[13px] font-semibold text-bk-redink">{t("searchFailed")}</span>
          ) : players.length === 0 ? (
            <span className="text-[13px] text-bk-dim">{t("none")}</span>
          ) : (
            <ul
              aria-label={t("players")}
              className="flex max-h-[132px] flex-col overflow-y-auto border border-bk-line [@media(max-height:520px)]:max-h-[88px]"
            >
              {players.map((player) => {
                const on = picked?.uuid === player.uuid
                return (
                  <li key={player.uuid} className="border-b border-bk-line last:border-b-0">
                    <button
                      type="button"
                      aria-pressed={on}
                      disabled={sending}
                      onClick={() => pick(player)}
                      className={`flex min-h-11 w-full items-center gap-2.5 px-2.5 text-left font-bold ${FOCUS} focus-visible:-outline-offset-[3px] [@media(max-height:520px)]:min-h-9 ${
                        on ? "bg-bk-ink text-bk-paper" : "hover:bg-bk-board"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-6 w-6 flex-none items-center justify-center rounded-[2px] text-xs font-extrabold text-white"
                        style={{ background: nameColour(player.name) }}
                      >
                        {nameInitial(player.name)}
                      </span>
                      <span className="min-w-0 truncate">{player.name}</span>
                      {on ? <BkIcon name="check" className="ml-auto !h-4 !w-4" /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <label className="flex flex-col gap-1 text-[13px] font-bold">
          <span className="flex items-baseline gap-2">
            <span className="flex-1">{t("note", { max: GIFT_NOTE_MAX })}</span>
            <span className={MONO} aria-hidden="true">
              {t("noteCount", { count: note.length, max: GIFT_NOTE_MAX })}
            </span>
          </span>
          <textarea
            className={`${INPUT} !h-16 resize-none py-2 [@media(max-height:520px)]:!h-12`}
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, GIFT_NOTE_MAX))}
            maxLength={GIFT_NOTE_MAX}
            placeholder={t("notePlaceholder")}
            disabled={sending}
          />
        </label>

        <div className="flex items-baseline justify-between gap-2">
          <span className={picked ? undefined : "text-bk-dim"}>{picked ? t("for", { name: picked.name }) : t("pick")}</span>
          <b className="text-lg font-extrabold">{price}</b>
        </div>
      </div>

      <div className="flex flex-none flex-col gap-1.5 border-t-2 border-bk-ink px-4 py-3 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-2">
        {why ? (
          <span role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-bk-redink">
            <BkIcon name="warn" className="!h-4 !w-4" />
            {why}
          </span>
        ) : null}
        <div className="flex items-center gap-2">
          <button type="button" className={BTN} onClick={close} disabled={sending}>
            {t("cancel")}
          </button>
          <button
            type="button"
            className={`${BTN_PRI} min-w-0 flex-1 !px-2.5`}
            onClick={() => void submit()}
            disabled={sending || reason !== null || failure === "ownAccount" || failure === "noSession"}
            aria-busy={sending || undefined}
          >
            {sending ? (
              <>
                <span aria-hidden="true" className="h-4 w-4 animate-bk-rot rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
                {t("sending")}
              </>
            ) : (
              <span className="truncate">{picked ? t("send", { name: picked.name, price }) : t("sendShort", { price })}</span>
            )}
          </button>
        </div>
        <span className="text-xs text-bk-dim">{t("footnote")}</span>
      </div>
    </ModalShell>
  )
}
