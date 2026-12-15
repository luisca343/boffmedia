"use client"

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { useSession } from "next-auth/react"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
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
 * catalogue loads, lines whose piece is gone leave the cesta with one toast.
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
  const linesRef = useRef(lines)
  linesRef.current = lines

  useEffect(() => {
    if (status === "loading") return
    const key = storageKey(uuid)
    setLines(readLines(key))
    setWithdrawn(new Map())
    setLoadedFor(key)
  }, [status, uuid])

  useEffect(() => {
    if (!loadedFor) return
    try {
      if (lines.length > 0) window.localStorage.setItem(loadedFor, JSON.stringify(lines))
      else window.localStorage.removeItem(loadedFor)
    } catch {
      // Private mode or a full quota: the cesta still works for this visit.
    }
  }, [lines, loadedFor])

  // Re-check the stored lines against the live catalogue (and the runs) whenever either changes hands.
  const pieces = catalogue.data
  useEffect(() => {
    if (!pieces || !loadedFor) return
    const { lines: next, dropped } = revalidateCesta(linesRef.current, pieces, numbered)
    if (next === linesRef.current) return
    setLines(next)
    if (dropped.length > 0) toast(t("dropped", { count: dropped.length }), "info", 4200)
  }, [pieces, numbered, loadedFor, t])

  const add = useCallback(
    (slug: string, qty = 1) => setLines((current) => addToCesta(current, slug, qty, numberedRef.current)),
    [],
  )
  const addMany = useCallback(
    (items: readonly AddManyItem[]) => {
      const { lines: next, skipped } = addManyToCesta(linesRef.current, items, pieces ?? [], numberedRef.current)
      setLines(next)
      setOpen(true)
      if (skipped.length > 0) toast(t("skipped", { count: skipped.length, names: skipped.join(", ") }), "info", 4200)
    },
    [pieces, t],
  )
  const setQty = useCallback(
    (slug: string, qty: number) => setLines((current) => setCestaQty(current, slug, qty, numberedRef.current)),
    [],
  )
  const remove = useCallback((slug: string) => {
    setLines((current) => removeFromCesta(current, slug))
    setWithdrawn((current) => {
      if (!current.has(slug)) return current
      const next = new Map(current)
      next.delete(slug)
      return next
    })
  }, [])
  const clear = useCallback(() => {
    setLines([])
    setWithdrawn(new Map())
  }, [])
  const markWithdrawn = useCallback(
    (slugs: string[], why: WithdrawnWhy = "gone") => setWithdrawn(new Map(slugs.map((slug) => [slug, why]))),
    [],
  )

  const value = useMemo<CestaApi>(
    () => ({ lines, count: cestaCount(lines), add, addMany, setQty, remove, clear, withdrawn, markWithdrawn, numbered, open, setOpen }),
    [lines, add, addMany, setQty, remove, clear, withdrawn, markWithdrawn, numbered, open],
  )
  return createElement(CestaContext.Provider, { value }, children)
}

export function useCesta(): CestaApi {
  const value = useContext(CestaContext)
  if (!value) throw new Error("useCesta needs the Bidkea layout's CestaProvider")
  return value
}
