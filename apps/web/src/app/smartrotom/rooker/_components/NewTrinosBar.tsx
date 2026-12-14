"use client"

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Avatar } from "./ui"
import { useNewTrinos } from "../_hooks/queries"
import type { FeedChip, FeedTab } from "../_types"

/**
 * «N trinos nuevos»: the bar that offers trinos published since the reader's list was
 * fetched. It hangs from a zero-height sticky anchor placed after the compose row
 * (`absolute top-0`), so it overlays the first trino instead of pushing the list down:
 * nothing the reader is aiming at moves when it appears, and the composer stays visible.
 * Once scrolled, the anchor pins under the tabs-and-chips header.
 *
 * Pressing it refetches page 1 and scrolls the column back to the top. It is a real button,
 * announced politely when the count changes.
 */
export function NewTrinosBar({ tab, chip }: { tab: FeedTab; chip: FeedChip }) {
  const t = useTranslations("rooker")
  const { count, authors, load } = useNewTrinos(tab, chip)
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)

  if (count < 1) return null

  const press = async () => {
    if (busy) return
    setBusy(true)
    try {
      await load()
    } finally {
      setBusy(false)
    }
    ref.current?.closest(".rk-scroll")?.scrollTo({ top: 0 })
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={press}
      disabled={busy}
      aria-live="polite"
      className="absolute inset-x-0 top-0 z-10 flex h-11 items-center justify-center gap-2 whitespace-nowrap border-b border-rk-line bg-rk-elevated text-[0.875rem] font-bold text-rk-accent-ink transition-colors hover:bg-rk-raised disabled:opacity-70"
    >
      {authors.length > 0 && (
        <span aria-hidden="true" className="flex items-center">
          {authors.map((a, i) => (
            <span key={a.uuid} className={i > 0 ? "-ml-1.5" : undefined}>
              <Avatar user={a} size={22} ring={false} />
            </span>
          ))}
        </span>
      )}
      <span>{t("feed.newTrinos", { count })}</span>
    </button>
  )
}
