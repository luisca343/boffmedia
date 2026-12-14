"use client"

import { useCallback, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "@/components/smartrotom/behavior/toast"
import type { BidkeaPiece } from "./apiTypes"

export const PIECE_PARAM = "pieza"

/** The slug this page pushed a history entry for, so closing it can step Back instead of stacking. */
let pushedFor: string | null = null

function urlWith(slug: string | null): string {
  const url = new URL(window.location.href)
  if (slug) url.searchParams.set(PIECE_PARAM, slug)
  else url.searchParams.delete(PIECE_PARAM)
  return `${url.pathname}${url.search}${url.hash}`
}

export interface PieceParam {
  slug: string | null
  /** The open piece, once the catalogue has it. */
  piece: BidkeaPiece | null
  open: (slug: string) => void
  close: () => void
}

/**
 * The open piece lives in the URL as `?pieza=<slug>` on any section, so a piece can be shared,
 * reloaded, and closed with browser Back. Opening from a closed panel pushes one history entry;
 * switching pieces replaces it, so Back always closes the panel instead of walking past pieces.
 *
 * `guard` (set by the one panel host) checks the slug against the loaded catalogue: an unknown or
 * inactive slug leaves the catalogue showing, says «Esa pieza ya no está» and strips the param.
 */
export function usePieceParam(pieces: readonly BidkeaPiece[] | undefined, { guard = false } = {}): PieceParam {
  const t = useTranslations("bidkea.pieza")
  const params = useSearchParams()
  const slug = params.get(PIECE_PARAM)
  const piece = (slug && pieces?.find((candidate) => candidate.slug === slug)) || null

  const open = useCallback((next: string) => {
    const current = new URL(window.location.href).searchParams.get(PIECE_PARAM)
    if (current === next) return
    if (current) {
      window.history.replaceState(null, "", urlWith(next))
      if (pushedFor) pushedFor = next
    } else {
      window.history.pushState(null, "", urlWith(next))
      pushedFor = next
    }
  }, [])

  const close = useCallback(() => {
    const current = new URL(window.location.href).searchParams.get(PIECE_PARAM)
    if (!current) return
    if (pushedFor === current) {
      pushedFor = null
      window.history.back()
      return
    }
    pushedFor = null
    window.history.replaceState(null, "", urlWith(null))
  }, [])

  useEffect(() => {
    if (!guard || !slug || !pieces) return
    if (pieces.some((candidate) => candidate.slug === slug)) return
    toast(t("gone"), "info", 3600)
    pushedFor = null
    window.history.replaceState(null, "", urlWith(null))
  }, [guard, slug, pieces, t])

  // Back closed the panel: the pushed entry is gone.
  useEffect(() => {
    if (!slug) pushedFor = null
  }, [slug])

  return { slug, piece, open, close }
}
