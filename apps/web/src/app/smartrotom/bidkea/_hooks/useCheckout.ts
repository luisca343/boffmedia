"use client"

import { useCallback, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ApiError, rotomAuthedPOSTOrThrow } from "@/services/boffAPI"
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit"
import type { CestaLine } from "../_utils/cesta"
import type { BidkeaCheckoutResult, CheckoutBody } from "./apiTypes"
import { bkKeys, useBidkeaAccount } from "./queries"
import { useCesta, type WithdrawnWhy } from "./useCesta"

/** Why the server refused, one kind per message the footer shows (RF-26). */
export type PayRefusal =
  | { kind: "short" }
  | { kind: "unavailable"; slugs: string[]; why: WithdrawnWhy }
  | { kind: "noAccount" }
  | { kind: "noSession" }
  | { kind: "failed" }

/** The attempt in flight or of unknown outcome: its key survives a reload until an answer is known. */
export interface Attempt {
  key: string
  /** The lines the key was minted for: a key never travels with a different basket. */
  sig: string
  /** BIDKEA_FAILED answers seen for this key (the second one drops it). */
  failures: number
}

/**
 * Where an attempt's key lives. The cesta and a gift keep separate slots, so opening the gift dialog
 * never replaces the key of a cesta payment whose outcome is still unknown (and the other way round).
 */
export type AttemptKind = "checkout" | "gift"
const attemptKey = (uuid: string, kind: AttemptKind) => `bidkea.${kind}.${uuid}`
const signature = (lines: readonly CestaLine[]) =>
  [...lines]
    .map((line) => `${line.slug}:${line.qty}`)
    .sort()
    .join(",")

export function readAttempt(uuid: string, kind: AttemptKind = "checkout"): Attempt | null {
  try {
    const raw = window.localStorage.getItem(attemptKey(uuid, kind))
    const parsed = raw ? (JSON.parse(raw) as Partial<Attempt>) : null
    return parsed && typeof parsed.key === "string" && typeof parsed.sig === "string"
      ? { key: parsed.key, sig: parsed.sig, failures: Number(parsed.failures) || 0 }
      : null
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
 * Pays the cesta in one call. Each attempt carries ONE client key, stored until the outcome is
 * known, so a lost answer, a timeout or a reload during «Pagando» retries with the same key and the
 * server answers with the same order (never a second charge). A full refusal drops the key, so the
 * next press is a new attempt. While the call runs the lines are frozen and a second press does
 * nothing (useGuardedSubmit).
 */
export function useCheckout() {
  const qc = useQueryClient()
  const { uuid } = useBidkeaAccount()
  const cesta = useCesta()
  const [result, setResult] = useState<BidkeaCheckoutResult | null>(null)
  const [refusal, setRefusal] = useState<PayRefusal | null>(null)

  const run = useCallback(
    async (lines: CestaLine[]) => {
      if (!uuid || lines.length === 0) return
      setRefusal(null)
      const sig = signature(lines)
      const stored = readAttempt(uuid)
      const attempt: Attempt = stored && stored.sig === sig ? stored : { key: crypto.randomUUID(), sig, failures: 0 }
      writeAttempt(uuid, attempt)

      const body: CheckoutBody = { key: attempt.key, lines: lines.map(({ slug, qty }) => ({ slug, qty })) }
      try {
        const paid = await rotomAuthedPOSTOrThrow<BidkeaCheckoutResult>("/bidkea/checkout", body)
        writeAttempt(uuid, null)
        cesta.clear()
        setResult(paid)
        qc.setQueryData(bkKeys.balance(uuid), paid.balanceAfter)
        void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
        void qc.invalidateQueries({ queryKey: bkKeys.orders(uuid) })
        void qc.invalidateQueries({ queryKey: bkKeys.editions(uuid) })
      } catch (error) {
        const code = error instanceof ApiError ? error.code : undefined
        const status = error instanceof ApiError ? error.statusCode : 0
        // No answer, or a server error: the charge may have happened. Keep the key for the retry.
        if (!(error instanceof ApiError) || status === 0 || status >= 500) {
          setRefusal({ kind: "failed" })
          return
        }
        if (code === "BIDKEA_FAILED" && attempt.failures === 0) {
          writeAttempt(uuid, { ...attempt, failures: 1 })
          setRefusal({ kind: "failed" })
          return
        }
        writeAttempt(uuid, null)
        if (code === "BIDKEA_SHORT_BALANCE") {
          setRefusal({ kind: "short" })
          void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
        } else if (code === "BIDKEA_PIECE_UNAVAILABLE") {
          const slugs = unavailableSlugs(error as ApiError, lines)
          cesta.markWithdrawn(slugs, "gone")
          setRefusal({ kind: "unavailable", slugs, why: "gone" })
        } else if (code && code in EDITION_REFUSALS) {
          // Nothing was charged; the other lines stay and the run's stock is read again.
          const why = EDITION_REFUSALS[code]
          const slugs = unavailableSlugs(error as ApiError, lines)
          cesta.markWithdrawn(slugs, why)
          setRefusal({ kind: "unavailable", slugs, why })
          void qc.invalidateQueries({ queryKey: bkKeys.editions(uuid) })
        } else if (code === "BIDKEA_NO_ACCOUNT") {
          setRefusal({ kind: "noAccount" })
          void qc.invalidateQueries({ queryKey: bkKeys.balance(uuid) })
        } else if (status === 401 || status === 403) {
          setRefusal({ kind: "noSession" })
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

  return { pay: submit, paying: isPending, result, refusal, reset }
}
