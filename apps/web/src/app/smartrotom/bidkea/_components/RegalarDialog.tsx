"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit"
import { ApiError, rotomAuthedPOSTOrThrow } from "@/services/boffAPI"
import type { BidkeaCheckoutResult, BidkeaPiece, BidkeaPlayer } from "../_hooks/apiTypes"
import { PLAYER_SEARCH_MIN, bkKeys, useBalance, useBidkeaAccount, usePlayerSearch } from "../_hooks/queries"
import { readAttempt, useAttemptSlot, writeAttempt } from "../_hooks/useCheckout"
import { giftSignature, isDefinitiveRefusal, type Attempt } from "../_utils/attempt"
import { giftBlockedReason, type GiftRefusal } from "../_utils/buyReasons"
import { nameColour, nameInitial } from "../_utils/initial"
import { fmtMoney } from "../_utils/money"
import { withPayLock } from "../_utils/payLock"
import { BkIcon } from "./BkIcon"
import { BTN, BTN_PRI, FOCUS, IB, MONO } from "./classes"
import { BK_SCOPE } from "./VerEnGrande"

/** The longest note the server keeps (RF-70). */
export const GIFT_NOTE_MAX = 80
const SEARCH_DELAY_MS = 250

/**
 * A failure that is not about the recipient: «failed» is a definitive refusal (nothing charged),
 * «unknown» an answer that may hide a charge (the key is kept), «previousRefused» the earlier
 * unconfirmed gift turned out refused, «changed» another tab settled or started a gift first (nothing
 * sent from here), «conflict» the key already belongs to another payment (one may exist, W-M4).
 */
type GiftFailure = "failed" | "noSession" | "ownAccount" | "unknown" | "priceChanged" | "previousRefused" | "changed" | "conflict"

const INPUT =
  "h-10 w-full rounded-[3px] border-2 border-bk-line bg-bk-bg px-2.5 text-[14px] font-medium text-bk-ink outline-none placeholder:text-bk-dim placeholder:opacity-100 focus:border-bk-ink"

export interface RegalarDialogProps {
  piece: BidkeaPiece
  onClose: () => void
}

/**
 * «Regalar NAME»: pick a player from the existing directory, write an optional note and pay ONE
 * piece for them straight away, without the cesta (D18). The key lifecycle is the cesta's
 * (useCheckout): one key and its exact body per attempt, kept in its own slot until a definitive
 * answer, so a lost answer retries the same order and never charges twice (RF-71). A gift of unknown
 * outcome for another piece, player or note is confirmed first («Confirmar ese regalo»), never
 * replaced by a new key (review W3). Sent: the dialog closes with «Regalo enviado a …» and the
 * balance refetches (RF-68..RF-72). The body carries the picked player's uuid, the identity the server
 * delivers to (W-M4). A press runs under the per-player pay lock and sends nothing when another tab
 * changed the stored gift since this dialog last showed it (W-M1). Portaled: viewport media queries,
 * not `bkq-*`.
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
  /** The stored gift of unknown outcome, if any (mirrors localStorage for rendering). */
  const [unconfirmed, setUnconfirmedState] = useState<Attempt | null>(null)
  const unconfirmedRef = useRef<Attempt | null>(null)
  const setUnconfirmed = useCallback((attempt: Attempt | null) => {
    unconfirmedRef.current = attempt
    setUnconfirmedState(attempt)
  }, [])
  useEffect(() => {
    setUnconfirmed(account.uuid ? readAttempt(account.uuid, "gift") : null)
  }, [account.uuid, setUnconfirmed])
  // Another tab started or settled a gift: show it, and drop what this dialog said about the old one.
  useAttemptSlot(account.uuid, "gift", (attempt) => {
    setUnconfirmed(attempt)
    setFailure((current) => (current === "unknown" || current === "noSession" ? null : current))
  })

  // The directory is asked once the typing settles.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearched(query.trim()), SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [query])
  const search = usePlayerSearch(searched)
  const searching = searched.length >= PLAYER_SEARCH_MIN

  const sig = picked ? giftSignature(piece.slug, picked.uuid, note.trim()) : null
  const previous = unconfirmed && unconfirmed.sig !== sig ? unconfirmed : null
  const sameUnconfirmed = unconfirmed !== null && unconfirmed.sig === sig
  const reason = giftBlockedReason({
    recipientUuid: picked?.uuid ?? null,
    selfUuid: account.uuid,
    price: piece.price,
    // This very gift may already have taken the money: its retry is never blocked as short.
    balance: sameUnconfirmed ? undefined : balance.data,
    refused,
  })
  const price = fmtMoney(piece.price)

  const pick = (player: BidkeaPlayer) => {
    setPicked(player)
    setFailure(null)
    // A refusal was about the previous recipient; a withdrawn piece stays withdrawn.
    setRefused((current) => (current === "gone" ? current : null))
  }

  const send = useCallback(async (uuid: string) => {
    const save = (attempt: Attempt | null) => {
      writeAttempt(uuid, attempt, "gift")
      setUnconfirmed(attempt)
    }
    setFailure(null)
    const cleanNote = note.trim()
    const current = picked ? giftSignature(piece.slug, picked.uuid, cleanNote) : null
    // Read again on every press: another tab may have resolved or started one (W-M1). When it
    // differs from what this dialog shows, show the stored one and send nothing.
    const kept = readAttempt(uuid, "gift")
    if ((kept?.body.key ?? null) !== (unconfirmedRef.current?.body.key ?? null)) {
      setUnconfirmed(kept)
      setFailure("changed")
      return
    }
    const confirmingPrevious = kept !== null && kept.sig !== current
    if (!kept && (!picked || !current)) return
    const attempt: Attempt = kept ?? {
      sig: current!,
      label: piece.name,
      body: {
        key: crypto.randomUUID(),
        lines: [{ slug: piece.slug, qty: 1 }],
        expectedTotal: piece.price,
        gift: { to: picked!.name, toUuid: picked!.uuid, ...(cleanNote ? { note: cleanNote } : {}) },
      },
    }
    save(attempt)

    try {
      const paid = await rotomAuthedPOSTOrThrow<BidkeaCheckoutResult>("/bidkea/checkout", attempt.body)
      save(null)
      qc.setQueryData(bkKeys.balance(uuid), paid.balanceAfter)
      void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
      void qc.invalidateQueries({ queryKey: bkKeys.orders(uuid) })
      toast(t("sent", { name: attempt.body.gift?.to ?? "" }), "success")
      // The earlier gift is settled; the one on screen can now be sent.
      if (!confirmingPrevious) onClose()
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined
      const status = error instanceof ApiError ? error.statusCode : 0
      if (!isDefinitiveRefusal(status, code)) {
        // The charge may have happened: keep the key and the body for the retry.
        setFailure(status === 401 || status === 403 ? "noSession" : "unknown")
        return
      }
      save(null)
      void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
      if (code === "BANK_IDEMPOTENCY_CONFLICT") {
        // Never «nothing was charged»: an earlier payment may hold this key (W-M4). The player is
        // told before any new key can pay this gift again.
        setFailure("conflict")
        void qc.invalidateQueries({ queryKey: bkKeys.orders(uuid) })
        return
      }
      if (confirmingPrevious) {
        setFailure("previousRefused")
        void qc.invalidateQueries({ queryKey: bkKeys.catalogue })
        return
      }
      if (code === "BIDKEA_SHORT_BALANCE") {
        // «Te faltan» shows once the balance has refetched; until then, the generic line.
        setFailure("failed")
      } else if (code === "BIDKEA_PRICE_CHANGED") {
        await qc.invalidateQueries({ queryKey: bkKeys.catalogue })
        setFailure("priceChanged")
      } else if (code === "BIDKEA_PIECE_UNAVAILABLE") {
        setRefused("gone")
        void qc.invalidateQueries({ queryKey: bkKeys.catalogue })
      } else if (code === "BIDKEA_GIFT_UNKNOWN_PLAYER") {
        setRefused("unknown")
      } else if (code === "BIDKEA_GIFT_NO_ACCOUNT") {
        setRefused("noAccount")
      } else if (code === "BIDKEA_GIFT_INVALID" && picked?.uuid === uuid) {
        setRefused("self")
      } else if (code === "BIDKEA_NO_ACCOUNT") {
        setFailure("ownAccount")
      } else {
        setFailure("failed")
      }
    }
  }, [picked, note, piece.slug, piece.name, piece.price, qc, t, onClose, setUnconfirmed])

  const run = useCallback(async () => {
    const uuid = account.uuid
    if (uuid) await withPayLock(uuid, () => send(uuid))
  }, [account.uuid, send])

  const { submit, isPending: sending } = useGuardedSubmit(run)
  const close = () => {
    if (!sending) onClose()
  }

  let failureText: string | null = null
  if (failure === "ownAccount") failureText = tBuy("noAccount")
  else if (failure === "priceChanged") failureText = t("priceChanged", { price })
  else if (failure === "previousRefused") failureText = t("previousRefused")
  else if (failure === "unknown") failureText = t("unknown")
  else if (failure === "changed") failureText = t("changed")
  else if (failure) failureText = tErr(failure)

  let why: string | null = null
  if (previous) {
    why = failureText ?? t("previous", { piece: previous.label ?? "", name: previous.body.gift?.to ?? "" })
  } else if (reason && reason !== "noRecipient") {
    why = t(`reasons.${reason}`, {
      name: reason === "gone" ? piece.name : (picked?.name ?? ""),
      amount: fmtMoney(Math.max(0, piece.price - (balance.data ?? 0))),
    })
  } else if (failureText) why = failureText
  else if (sameUnconfirmed) why = t("unknown")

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
            className={`${INPUT} [&::-webkit-search-cancel-button]:appearance-none`}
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

        {/* Once someone is picked, the ticked row and the button carry the name and the price. */}
        {picked ? null : <span className="text-bk-dim">{t("pick")}</span>}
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
            disabled={
              sending ||
              failure === "noSession" ||
              (!previous && (reason !== null || failure === "ownAccount"))
            }
            aria-busy={sending || undefined}
          >
            {sending ? (
              <>
                <span aria-hidden="true" className="h-4 w-4 animate-bk-rot rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
                {t("sending")}
              </>
            ) : previous ? (
              <span className="truncate">{t("confirmPrevious")}</span>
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
