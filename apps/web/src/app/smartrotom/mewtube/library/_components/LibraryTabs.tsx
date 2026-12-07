import Link from "next/link"
import { useTranslations } from "next-intl"
import { cx } from "../../_components/ui"
import { MEWTUBE_BASE } from "../../_utils/youtube"

export const LIBRARY_TABS = ["overview", "later", "liked", "following", "history"] as const
export type LibraryTab = (typeof LIBRARY_TABS)[number]

/** The tab of a ?tab= value; anything else (or nothing) is the Resumen. */
export function parseLibraryTab(raw: string | string[] | undefined): LibraryTab {
  const value = Array.isArray(raw) ? raw[0] : raw
  return (LIBRARY_TABS as readonly string[]).includes(value ?? "") ? (value as LibraryTab) : "overview"
}

const LABEL: Record<LibraryTab, "tabOverview" | "later" | "liked" | "following" | "tabHistory"> = {
  overview: "tabOverview",
  later: "later",
  liked: "liked",
  following: "following",
  history: "tabHistory",
}

/**
 * The Biblioteca's sections as links (Tube-Library): each one is a real URL
 * (`?tab=`), so Back, reload and sharing land on the same tab. The current one
 * carries aria-current and the accent underline.
 */
export function LibraryTabs({ current }: { current: LibraryTab }) {
  const t = useTranslations("mewtube.library")
  return (
    <nav aria-label={t("tabsLabel")} className="flex flex-wrap gap-x-1 border-b border-mtb-line">
      {LIBRARY_TABS.map((tab) => (
        <Link
          key={tab}
          href={tab === "overview" ? `${MEWTUBE_BASE}/library` : `${MEWTUBE_BASE}/library?tab=${tab}`}
          aria-current={tab === current ? "page" : undefined}
          className={cx(
            "flex h-12 items-center whitespace-nowrap px-3.5 font-mtb-display text-mtb-card transition-colors",
            tab === current ? "text-mtb-ink shadow-mtb-tab" : "text-mtb-ink-2 hover:text-mtb-accent-text",
          )}
        >
          {t(LABEL[tab])}
        </Link>
      ))}
    </nav>
  )
}
