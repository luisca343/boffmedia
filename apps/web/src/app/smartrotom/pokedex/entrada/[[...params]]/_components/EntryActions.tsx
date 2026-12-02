"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { BookmarkIcon, Share2 } from "@boffmedia/ui"
import { useFavorite } from "../../../_hooks/useFavorites"

/**
 * Share (Web Share API, else copy the entry URL) and a local favourite toggle.
 * `shareName` must already respect the UNSEEN rule — it is what a share sheet shows.
 */
export function EntryActions({ dex, form, shareName }: { dex: number; form: string; shareName: string }) {
  const t = useTranslations("pokedex")
  const [isFavorite, toggleFavorite] = useFavorite(dex, form)
  const [popKey, setPopKey] = useState(0)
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
        // The user closed the sheet: done. Anything else (no permission, unsupported data) → copy.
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

  const onFavorite = () => {
    if (!isFavorite) setPopKey((k) => k + 1)
    toggleFavorite()
  }

  const shareLabel = t("hero.share")
  const favoriteLabel = isFavorite ? t("hero.favoriteRemove") : t("hero.favoriteAdd")

  return (
    <div className="dex-actions-secondary flex items-center gap-1.5">
      <div className="relative">
        <button type="button" onClick={share} aria-label={shareLabel} title={shareLabel} className="dex-icon-btn dex-focus">
          <Share2 className="h-4 w-4" />
        </button>
        <span role="status" aria-live="polite" className={feedback ? "dex-toast" : "sr-only"}>
          {feedback === "copied" ? t("hero.copied") : feedback === "failed" ? t("hero.copyFailed") : ""}
        </span>
      </div>
      <button
        type="button"
        onClick={onFavorite}
        aria-pressed={isFavorite}
        aria-label={favoriteLabel}
        title={favoriteLabel}
        className="dex-icon-btn dex-focus"
      >
        <span key={popKey} className={popKey > 0 && isFavorite ? "dex-pop inline-grid" : "inline-grid"}>
          <BookmarkIcon className="h-4 w-4" fill={isFavorite ? "currentColor" : undefined} />
        </span>
      </button>
    </div>
  )
}
