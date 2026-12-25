"use client"

import * as React from "react"
import { cn } from "@boffmedia/ui"
import { useLocale, useToolT, MEWGENICS_NS } from "./i18n"
import { getMewGameVersion } from "./mew-store-state"
import type { MewArea } from "./codex/codex-config"

const AREAS: MewArea[] = ["codex", "classes", "run", "cats"]

/** "versión 1.0.3 · 7 sept 2026": which game build the data comes from. Null
 *  for a dataset published without that block. */
function useGameLabel(ready: boolean): string | null {
  const t = useToolT(MEWGENICS_NS)
  const locale = useLocale()
  const game = ready ? getMewGameVersion() : null
  const name = game?.name || game?.steamBuild
  if (!name) return null
  const when = game?.updatedAt ? new Date(game.updatedAt) : null
  if (!when || Number.isNaN(when.getTime())) return t("chrome.gameVersion", { name })
  // UTC: the stamp is the moment Steam published the build, not a local date.
  const date = when.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
  return t("chrome.gameVersionDated", { name, date })
}

/**
 * The cabinet bar: the game's name and four cardboard signs hanging from it.
 * Shared by the codex and the cat builder, so the section reads as one place.
 */
export const MewBar = React.forwardRef<HTMLDivElement, { area: MewArea; onPick: (area: MewArea) => void; ready: boolean }>(
  function MewBar({ area, onPick, ready }, ref) {
    const t = useToolT(MEWGENICS_NS)
    const version = useGameLabel(ready)
    return (
      <div ref={ref} className="mp-bar">
        <h1 className="mp-ttl">Mewgenics</h1>
        <nav className="mp-tabs" aria-label={t("chrome.tabsAriaLabel")}>
          {AREAS.map((a) => (
            <button key={a} type="button" aria-current={a === area ? "page" : undefined} className={cn("mp-tab", a === area && "mp-on")} onClick={() => onPick(a)}>
              <span className="mp-sg">{t(`area.${a}`)}</span>
            </button>
          ))}
        </nav>
        {version && <span className="mp-build">{version}</span>}
      </div>
    )
  },
)
