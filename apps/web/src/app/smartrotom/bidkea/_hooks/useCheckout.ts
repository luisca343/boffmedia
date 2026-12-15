"use client"

import { useCallback, useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ApiError, rotomAuthedPOSTOrThrow } from "@/services/boffAPI"
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit"
import { isDefinitiveRefusal, lineSignature, parseAttempt, subtractPaid, type Attempt } from "../_utils/attempt"
import type { CestaLine } from "../_utils/cesta"
import type { BidkeaCheckoutResult } from "./apiTypes"
import { bkKeys, useBidkeaAccount } from "./queries"
import { useCesta, type WithdrawnWhy } from "./useCesta"

export type { Attempt } from "../_utils/attempt"

/** Why the payment did not land, one kind per message the footer shows (RF-26). */
export type PayRefusal =
  | { kind: "short" }
  /** `sig`: the basket it was refused for; a refusal that names no line clears once the basket changes. */
  | { kind: "unavailable"; slugs: string[]; why: WithdrawnWhy; sig: string }
  | { kind: "priceChanged" }
  | { kind: "noAccount" }
  | { kind: "noSession" }
  /** Refused for good, nothing charged (a cancelled key, a conflict, an invalid body). */
  | { kind: "failed" }
  /** No definitive answer: the charge may have happened. The key is kept for the retry. */
  | { kind: "unknown" }
  /** The earlier unconfirmed payment turned out refused: nothing was charged, the cesta can be paid. */
  | { kind: "previousRefused" }

/**
 * Where an attempt's key lives. The cesta and a gift keep separate slots, so opening the gift dialog
 * never replaces the key of a cesta payment whose outcome is still unknown (and the other way round).
 */
export type AttemptKind = "checkout" | "gift"
const attemptKey = (uuid: string, kind: AttemptKind) => `bidkea.${kind}.${uuid}`

export function readAttempt(uuid: string, kind: AttemptKind = "checkout"): Attempt | null {
  try {
    return parseAttempt(window.localStorage.getItem(attemptKey(uuid, kind)))
  } catch {
    return null
  }
}

export function writeAttempt(uuid: string, attempt: Attempt | null, kind: AttemptKind = "checkout") {
  try {
    if (attempt) window.localStorage.setItem(attemptKey(uuid, kind), JSON.stringify(attempt))
    else window.localStorage.removeItem(attemptKey(uuid, kind))
  } catch {
    // Without storage the key still lives for this call; a reload then mints a new one.
  }
}

/** The edition refusals (RF-62): each marks its line with its own reason. */
const EDITION_REFUSALS: Record<string, WithdrawnWhy> = {
  BIDKEA_EDITION_SOLD_OUT: "soldOut",
  BIDKEA_EDITION_OWNED: "owned",
  BIDKEA_EDITION_CLOSED: "closed",
}

/**
 * The slugs a refusal names ("Not on sale: a, b", "Edition unavailable: a"); empty when it names
 * none.
 */
function unavailableSlugs(error: ApiError, lines: readonly CestaLine[]): string[] {
  const named = /:\s*(.+)$/.exec(error.message)?.[1]?.split(",").map((slug) => slug.trim()) ?? []
  return named.filter((slug) => lines.some((line) => line.slug === slug))
}

/**
 * Pays the cesta in one call. Each attempt carries ONE client key and its exact body, stored until
 * the outcome is known (RF-24, RF-27):
 * - no answer, a 5xx, BIDKEA_PENDING, 401, 403 or any other unknown answer keeps it, and the next
 *   press resends the same body: the server answers with the same order, never a second charge;
 * - only a definitive refusal (isDefinitiveRefusal) drops it, so the next press is a new attempt.
 * An unconfirmed attempt is resolved before any other basket is paid (review W3): while one is
 * stored for a different basket, Pagar resends THAT attempt («Confirmar el pago de …»). Paid, its
 * lines come off the cesta and the receipt shows; refused, the player is told nothing was charged
 * and the next press pays the cesta. While the call runs the lines are frozen and a second press
 * does nothing (useGuardedSubmit).
 */
export function useCheckout() {
  const qc = useQueryClient()
  const { uuid } = useBidkeaAccount()
  const cesta = useCesta()
  const [result, setResult] = useState<BidkeaCheckoutResult | null>(null)
  const [refusal, setRefusal] = useState<PayRefusal | null>(null)
  /** The stored attempt of unknown outcome, if any (mirrors localStorage for rendering). */
  const [unconfirmed, setUnconfirmed] = useState<Attempt | null>(null)

  useEffect(() => {
    setUnconfirmed(uuid ? readAttempt(uuid) : null)
  }, [uuid])

  const run = useCallback(
    async (lines: CestaLine[], expectedTotal: number) => {
      if (!uuid || lines.length === 0) return
      const save = (attempt: Attempt | null) => {
        writeAttempt(uuid, attempt)
        setUnconfirmed(attempt)
      }
      setRefusal(null)
      const sig = lineSignature(lines)
      // Read again on every press: another tab may have resolved or started one.
      const kept = readAttempt(uuid)
      const previous = kept !== null && kept.sig !== sig
      const attempt: Attempt = kept ?? {
        sig,
        body: { key: crypto.randomUUID(), lines: lines.map(({ slug, qty }) => ({ slug, qty })), expectedTotal },
      }
      save(attempt)

      try {
        const paid = await rotomAuthedPOSTOrThrow<BidkeaCheckoutResult>("/bidkea/checkout", attempt.body)
        save(null)
        const left = subtractPaid(cesta.lines, paid.lines)
        if (left.length === 0) cesta.clear()
        else
          for (const line of cesta.lines) {
            const next = left.find((l) => l.slug === line.slug)
            if (!next) cesta.remove(line.slug)
            else if (next.qty !== line.qty) cesta.setQty(line.slug, next.qty)
          }
        setResult(paid)
        qc.setQueryData(bkKeys.balance(uuid), paid.balanceAfter)
        void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
        void qc.invalidateQueries({ queryKey: bkKeys.orders(uuid) })
        void qc.invalidateQueries({ queryKey: bkKeys.editions(uuid) })
      } catch (error) {
        const code = error instanceof ApiError ? error.code : undefined
        const status = error instanceof ApiError ? error.statusCode : 0
        if (!isDefinitiveRefusal(status, code)) {
          // The charge may have happened: keep the key and the body for the retry.
          setRefusal(status === 401 || status === 403 ? { kind: "noSession" } : { kind: "unknown" })
          return
        }
        save(null)
        void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
        if (previous) {
          // The earlier basket was refused (nothing charged); the cesta on screen is untouched.
          setRefusal({ kind: "previousRefused" })
          void qc.invalidateQueries({ queryKey: bkKeys.catalogue })
          void qc.invalidateQueries({ queryKey: bkKeys.editions(uuid) })
          return
        }
        if (code === "BIDKEA_SHORT_BALANCE") {
          setRefusal({ kind: "short" })
        } else if (code === "BIDKEA_PRICE_CHANGED") {
          // The cesta is priced from the live catalogue: once it is read again, the new total shows.
          await qc.invalidateQueries({ queryKey: bkKeys.catalogue })
          setRefusal({ kind: "priceChanged" })
        } else if (code === "BIDKEA_PIECE_UNAVAILABLE") {
          const slugs = unavailableSlugs(error as ApiError, lines)
          cesta.markWithdrawn(slugs, "gone")
          setRefusal({ kind: "unavailable", slugs, why: "gone", sig })
          // No line named: the catalogue read again drops the gone piece from the cesta (RF-21).
          if (slugs.length === 0) void qc.invalidateQueries({ queryKey: bkKeys.catalogue })
        } else if (code && code in EDITION_REFUSALS) {
          // Nothing was charged; the other lines stay and the run's stock is read again.
          const why = EDITION_REFUSALS[code]
          const slugs = unavailableSlugs(error as ApiError, lines)
          cesta.markWithdrawn(slugs, why)
          setRefusal({ kind: "unavailable", slugs, why, sig })
          void qc.invalidateQueries({ queryKey: bkKeys.editions(uuid) })
        } else if (code === "BIDKEA_NO_ACCOUNT") {
          setRefusal({ kind: "noAccount" })
        } else {
          setRefusal({ kind: "failed" })
        }
      }
    },
    [uuid, cesta, qc],
  )

  const { submit, isPending } = useGuardedSubmit(run)

  const reset = useCallback(() => {
    setResult(null)
    setRefusal(null)
  }, [])

  return { pay: submit, paying: isPending, result, refusal, unconfirmed, reset }
}
