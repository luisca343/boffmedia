"use client"

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { useSession } from "next-auth/react"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { lineSignature, subtractPaid } from "../_utils/attempt"
import { addManyToCesta, addToCesta, cestaCount, removeFromCesta, revalidateCesta, setCestaQty, type AddManyItem, type CestaLine } from "../_utils/cesta"
import { useCatalogue, useEditionMap } from "./queries"

const storageKey = (uuid: string | null) => `bidkea.cesta.${uuid ?? "anon"}`

function readLines(key: string): CestaLine[] {
  try {
    const raw = window.localStorage.getItem(key)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (line): line is CestaLine =>
        typeof line === "object" && line !== null && typeof line.slug === "string" && typeof line.qty === "number",
    )
  } catch {
    return []
  }
}

/** Why the server took a line out of the payment (RF-26, RF-62): it stays, marked, with «Quitar». */
export type WithdrawnWhy = "gone" | "soldOut" | "owned" | "closed"

export interface CestaApi {
  lines: CestaLine[]
  /** Total pieces, for the icon badge. */
  count: number
  add: (slug: string, qty?: number) => void
  /** Adds several pieces in one step (an ambiente's rows) and opens the cesta (RF-52). */
  addMany: (items: readonly AddManyItem[]) => void
  setQty: (slug: string, qty: number) => void
  remove: (slug: string) => void
  clear: () => void
  /** Takes a landed payment's lines off the cesta (lines added since stay). */
  subtract: (paid: readonly { slug: string; qty: number }[]) => void
  /**
   * Reads the stored cesta again (review W-M1): when another tab changed it (paid it, emptied it),
   * this tab adopts the stored lines and gets true, and must not pay what it was showing.
   */
  sync: () => boolean
  /** Lines the server refused, and why (RF-26, RF-62): marked, with «Quitar». */
  withdrawn: ReadonlyMap<string, WithdrawnWhy>
  markWithdrawn: (slugs: string[], why?: WithdrawnWhy) => void
  /** Numbered pieces (Ediciones): always one per line, «En la cesta» once added (RF-61). */
  numbered: ReadonlySet<string>
  /** The slide-over. */
  open: boolean
  setOpen: (open: boolean) => void
}

const CestaContext = createContext<CestaApi | null>(null)

/**
 * The cesta: slug and quantity per line, nothing else, in localStorage under the linked player's
 * uuid (or "anon"). Prices are never stored: every total is read from the live catalogue. When the
 * catalogue loads, lines whose piece is gone leave the cesta with one toast. Every change is written
 * to storage at once (not after the render), and a change another tab writes arrives through the
 * `storage` event, so two tabs show one cesta and a payment press compares against storage (W-M1).
 */
export function CestaProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("bidkea.cesta")
  const { status } = useSession()
  const uuid = useRotomUuid()
  const catalogue = useCatalogue()
  const editions = useEditionMap()
  const numbered = useMemo<ReadonlySet<string>>(() => new Set(editions.keys()), [editions])
  const numberedRef = useRef(numbered)
  numberedRef.current = numbered
  const [lines, setLines] = useState<CestaLine[]>([])
  const [withdrawn, setWithdrawn] = useState<ReadonlyMap<string, WithdrawnWhy>>(() => new Map())
  const [open, setOpen] = useState(false)
  /** The storage key the current lines belong to; null until the session says whose they are. */
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const loadedForRef = useRef<string | null>(null)
  const linesRef = useRef(lines)
  linesRef.current = lines
  /** False once a write failed (private mode, full quota): storage then no longer mirrors this tab. */
  const storedOk = useRef(true)

  /** The one way lines change in this tab: state and storage together, storage at once. */
  const commit = useCallback((next: CestaLine[]) => {
    linesRef.current = next
    setLines(next)
    const key = loadedForRef.current
    if (!key) return
    try {
      if (next.length > 0) window.localStorage.setItem(key, JSON.stringify(next))
      else window.localStorage.removeItem(key)
      storedOk.current = true
    } catch {
      // Private mode or a full quota: the cesta still works for this visit.
      storedOk.current = false
    }
  }, [])

  /** Takes lines another tab stored; markers stay only on the lines still there. */
  const adopt = useCallback((stored: CestaLine[]) => {
    linesRef.current = stored
    setLines(stored)
    setWithdrawn((current) => {
      const kept = [...current].filter(([slug]) => stored.some((line) => line.slug === slug))
      return kept.length === current.size ? current : new Map(kept)
    })
  }, [])

  useEffect(() => {
    if (status === "loading") return
    const key = storageKey(uuid)
    const stored = readLines(key)
    loadedForRef.current = key
    linesRef.current = stored
    setLines(stored)
    setWithdrawn(new Map())
    setLoadedFor(key)
  }, [status, uuid])

  // Another tab changed the cesta: show what it stored (W-M1). `key` null is a storage clear().
  useEffect(() => {
    if (!loadedFor) return
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== loadedFor) return
      const stored = readLines(loadedFor)
      if (lineSignature(stored) !== lineSignature(linesRef.current)) adopt(stored)
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [loadedFor, adopt])

  // Re-check the stored lines against the live catalogue (and the runs) whenever either changes hands.
  const pieces = catalogue.data
  useEffect(() => {
    if (!pieces || !loadedFor) return
    const { lines: next, dropped } = revalidateCesta(linesRef.current, pieces, numbered)
    if (next === linesRef.current) return
    commit(next)
    if (dropped.length > 0) toast(t("dropped", { count: dropped.length }), "info", 4200)
  }, [pieces, numbered, loadedFor, t, commit])

  const add = useCallback(
    (slug: string, qty = 1) => commit(addToCesta(linesRef.current, slug, qty, numberedRef.current)),
    [commit],
  )
  const addMany = useCallback(
    (items: readonly AddManyItem[]) => {
      const { lines: next, skipped } = addManyToCesta(linesRef.current, items, pieces ?? [], numberedRef.current)
      commit(next)
      setOpen(true)
      if (skipped.length > 0) toast(t("skipped", { count: skipped.length, names: skipped.join(", ") }), "info", 4200)
    },
    [pieces, t, commit],
  )
  const setQty = useCallback(
    (slug: string, qty: number) => commit(setCestaQty(linesRef.current, slug, qty, numberedRef.current)),
    [commit],
  )
  const remove = useCallback(
    (slug: string) => {
      commit(removeFromCesta(linesRef.current, slug))
      setWithdrawn((current) => {
        if (!current.has(slug)) return current
        const next = new Map(current)
        next.delete(slug)
        return next
      })
    },
    [commit],
  )
  const clear = useCallback(() => {
    commit([])
    setWithdrawn(new Map())
  }, [commit])
  const subtract = useCallback(
    (paid: readonly { slug: string; qty: number }[]) => {
      const left = subtractPaid(linesRef.current, paid)
      commit(left)
      setWithdrawn((current) => (left.length === 0 && current.size > 0 ? new Map() : current))
    },
    [commit],
  )
  const sync = useCallback((): boolean => {
    const key = loadedForRef.current
    // Storage that cannot be written does not mirror this tab: nothing to compare against.
    if (!key || !storedOk.current) return false
    const stored = readLines(key)
    if (lineSignature(stored) === lineSignature(linesRef.current)) return false
    adopt(stored)
    return true
  }, [adopt])
  const markWithdrawn = useCallback(
    (slugs: string[], why: WithdrawnWhy = "gone") => setWithdrawn(new Map(slugs.map((slug) => [slug, why]))),
    [],
  )

  const value = useMemo<CestaApi>(
    () => ({ lines, count: cestaCount(lines), add, addMany, setQty, remove, clear, subtract, sync, withdrawn, markWithdrawn, numbered, open, setOpen }),
    [lines, add, addMany, setQty, remove, clear, subtract, sync, withdrawn, markWithdrawn, numbered, open],
  )
  return createElement(CestaContext.Provider, { value }, children)
}

export function useCesta(): CestaApi {
  const value = useContext(CestaContext)
  if (!value) throw new Error("useCesta needs the Bidkea layout's CestaProvider")
  return value
}
