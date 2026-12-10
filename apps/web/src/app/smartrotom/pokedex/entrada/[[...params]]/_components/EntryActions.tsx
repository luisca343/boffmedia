"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFavorite } from "../../../_hooks/useFavorites"
import { FollowMark } from "../../../_components/DexBrand"

/**
 * Seguir / Siguiendo (the favourites store, relabelled: the visible label carries the state) and
 * Comparar (opens the comparison with this entry as side A) and Compartir (Web Share API, else copy the entry URL). `shareName` must already respect the UNSEEN
 * rule: it is what a share sheet shows. Feedback is a glyph change and a live region, never a
 * line inserted into the layout.
 */
export function EntryActions({ dex, form, shareName, compareHref }: { dex: number; form: string; shareName: string; compareHref: string }) {
  const t = useTranslations("pokedex")
  const [followed, toggleFollow] = useFavorite(dex, form)
  const [feedback, setFeedback] = useState<"copied" | "failed" | null>(null)

  useEffect(() => {
    if (!feedback) return
    const id = window.setTimeout(() => setFeedback(null), 1800)
    return () => window.clearTimeout(id)
  }, [feedback])

  const share = async () => {
    // No hash: the shared link opens the entry at the top, not at whatever section was last clicked.
    const url = `${window.location.origin}${window.location.pathname}`
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: t("hero.shareTitle", { name: shareName }), url })
        return
      } catch (error) {
        // The user closed the sheet: done. Anything else (no permission, unsupported data) falls back to copying.
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setFeedback("copied")
    } catch {
      setFeedback("failed")
    }
  }

  const shareLabel = t("hero.share")
  const live = feedback === "copied" ? t("hero.copied") : feedback === "failed" ? t("hero.copyFailed") : ""

  return (
    <div className="grid flex-none grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
      <button
        type="button"
        onClick={toggleFollow}
        className="inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-[7px] border border-pk-ln-3 px-3.5 text-[14px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3 pk-compact:h-8 pk-compact:px-2.5 pk-compact:text-[13px]"
      >
        {followed ? (
          <FollowMark size={16} />
        ) : (
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        )}
        <span className="truncate">{followed ? t("panel.following") : t("panel.follow")}</span>
      </button>
      <Link
        href={compareHref}
        className="inline-flex h-10 items-center justify-center rounded-[7px] border border-pk-ln-3 px-3 text-[14px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3 pk-compact:h-8 pk-compact:px-2.5 pk-compact:text-[13px]"
      >
        {t("comparar.action")}
      </Link>
      <button
        type="button"
        onClick={share}
        aria-label={shareLabel}
        title={live || shareLabel}
        className="inline-flex h-10 w-10 items-center justify-center rounded-[7px] border border-pk-ln-3 text-pk-tx-1 hover:bg-pk-gr-3 pk-compact:h-8 pk-compact:w-8"
      >
        {feedback === "copied" ? (
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12 5 5 9-10" />
          </svg>
        ) : (
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
          </svg>
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {live}
      </span>
    </div>
  )
}
