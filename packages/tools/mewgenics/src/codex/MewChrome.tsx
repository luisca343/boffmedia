"use client"

import * as React from "react"
import { MewScreenLink } from "../nav"
import { useToolT, useLocale, MEWGENICS_NS } from "../i18n"
import { Icon, ToolBarDivider, ToolBarSpacer, ToolHeaderButton } from "@boffmedia/ui"
import { MewIconButton } from "../mew-kit"
import { MewData } from "../mew-store"
import { getMewGameVersion } from "../mew-store-state"
import { MEW_CATS, mewCatKey } from "../mew-util"
import { MEW_SOUND_ENABLED } from "./useMewSounds"
import type { MewCodexModel } from "./useMewCodex"

// Presentational chrome strips driven by the codex model: brand/actions bar, the
// category tabs, and the visited-entity trail.

/** "versión 1.0.3 · 7 sept 2026": which game build the data comes from. Null
 *  for a dataset published without that block. */
function mewGameLabel(t: ReturnType<typeof useToolT>, locale: string): string | null {
  const game = getMewGameVersion()
  const name = game?.name || game?.steamBuild
  if (!name) return null
  const when = game?.updatedAt ? new Date(game.updatedAt) : null
  if (!when || Number.isNaN(when.getTime())) return t("chrome.gameVersion", { name })
  // UTC: the stamp is the moment Steam published the build, not a local date.
  const date = when.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
  return t("chrome.gameVersionDated", { name, date })
}

export function MewTopBar({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  const locale = useLocale()
  const { ready, total, randomPick, cursorEnabled, soundEnabled, setCursorEnabled, setSoundEnabled, playSound } = codex
  const handleRandomClick = () => {
    playSound("select")
    randomPick()
  }
  // The manifest is read before the data, so this is settled once `ready`.
  const gameLabel = ready ? mewGameLabel(t, locale) : null

  return (
    <>
      {/* Real h1 in the Mewgenics display face; meta is plain sentence case. */}
      <div className="grid min-w-0">
        <h1 className="truncate text-22/[1] tracking-text text-[color:var(--mwp-cream)] [font-family:var(--mwf-disp)] [text-shadow:2px_2px_0_var(--mwp-red-deep)]">
          {t("codex")} <span className="not-italic text-[color:var(--mwp-pink)]">Mewgenics</span>
        </h1>
        <p className="truncate text-13 leading-[1.2] text-[color:var(--mwp-cream-dim)] max-sm:hidden">
          {ready ? t("chrome.entries", { total: total.toLocaleString(locale) }) : t("chrome.entriesLoading")}
          {gameLabel ? ` · ${gameLabel}` : null}
        </p>
      </div>
      <ToolBarSpacer />
      <div
        className="flex min-w-0 flex-wrap items-center gap-1"
        style={{ "--tool-action-hue": "var(--mwp-pink)", "--focus-line": "var(--mwp-pink)" } as React.CSSProperties}
      >
        <MewIconButton
          icon="search"
          label={t("chrome.cursorToggleTitle")}
          onClick={() => setCursorEnabled(!cursorEnabled)}
          aria-pressed={cursorEnabled}
          selected={cursorEnabled}
        />
        {MEW_SOUND_ENABLED && (
          <MewIconButton
            icon="volume"
            label={t("chrome.soundToggleTitle")}
            onClick={() => setSoundEnabled(!soundEnabled)}
            aria-pressed={soundEnabled}
            selected={soundEnabled}
          />
        )}
        <ToolBarDivider className="mx-1" />
        {/* Through the nav seam: a route change on the web, a screen swap
            inside the same mounted tool in the launcher. */}
        <MewScreenLink
          screen="builder"
          title={t("chrome.catBuilderTitle")}
          className="inline-flex h-control-sm flex-none items-center gap-1.5 whitespace-nowrap border border-solid border-[color:var(--mwp-nline)] px-2.5 text-13 font-medium leading-none text-[color:var(--mwp-cream)] transition-colors hover:border-[color:var(--mwp-pink)] hover:text-[color:var(--mwp-pink)] focus-ring max-sm:w-control-sm max-sm:px-0 [border-radius:var(--wob-sm)]"
        >
          <Icon name="paw" size={14} aria-hidden />
          <span className="max-sm:sr-only">{t("chrome.catBuilder")}</span>
        </MewScreenLink>
        <ToolHeaderButton
          variant="ghost"
          icon="sparkles"
          label={t("chrome.random")}
          title={t("chrome.randomTitle")}
          iconOnlyBelow="sm"
          onClick={handleRandomClick}
          disabled={!ready}
        />
      </div>
    </>
  )
}

export function MewCatTabs({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  const { cat, ready, abilitiesLoading, pickCat, playSound } = codex
  const tablistRef = React.useRef<HTMLDivElement>(null)

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const tabs = Array.from(tablistRef.current?.querySelectorAll('[role="tab"]') || []) as HTMLButtonElement[]
    const activeIdx = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true")
    let targetIdx = -1

    if (e.key === "ArrowLeft") { targetIdx = activeIdx > 0 ? activeIdx - 1 : tabs.length - 1; e.preventDefault() }
    else if (e.key === "ArrowRight") { targetIdx = activeIdx < tabs.length - 1 ? activeIdx + 1 : 0; e.preventDefault() }
    else if (e.key === "Home") { targetIdx = 0; e.preventDefault() }
    else if (e.key === "End") { targetIdx = tabs.length - 1; e.preventDefault() }

    if (targetIdx >= 0 && tabs[targetIdx]) {
      const targetTab = tabs[targetIdx]
      const catKey = targetTab.getAttribute("data-cat-key")
      if (catKey) {
        playSound("tab")
        pickCat(catKey)
      }
      setTimeout(() => targetTab.focus(), 0)
    }
  }

  return (
    <div
      ref={tablistRef}
      className="-my-1 flex min-w-0 flex-1 basis-0 items-end gap-1.5 overflow-x-auto py-1 [scrollbar-width:thin]"
      role="tablist"
      aria-label={t("chrome.tabsAriaLabel")}
      onKeyDown={handleKeyDown}
    >
      {MEW_CATS.map((c, i) => {
        const on = c.key === cat
        const n = c.remote && abilitiesLoading && !(MewData.data[c.key] || []).length ? "…" : (MewData.data[c.key] || []).length
        return (
          <button
            key={c.key}
            type="button"
            role="tab"
            id={`mew-tab-${c.key}`}
            aria-selected={on}
            aria-controls={`mew-panel-${c.key}`}
            tabIndex={on ? 0 : -1}
            data-cat-key={c.key}
            style={{ "--h": c.hue } as React.CSSProperties}
            onClick={() => {
              playSound("tab")
              pickCat(c.key)
            }}
            className={
              "flex flex-none items-center gap-[0.4375rem] border-2 border-solid px-2.5 pb-1 pt-1.5 text-12/none tracking-display [font-family:var(--mwf-disp)] [border-radius:var(--wob-sm)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--mwp-red)] focus-visible:ring-offset-0 " +
              (i % 2 ? "[transform:rotate(0.8deg)]" : "[transform:rotate(-0.8deg)]") + " " +
              (on
                ? "border-[color:var(--mwp-ink)] bg-[hsl(var(--h)_55%_80%)] text-[color:var(--mwp-ink)] [box-shadow:var(--mwp-hard)] [transform:rotate(-1deg)_scale(1.05)] active:translate-y-0.5 active:[box-shadow:0_2px_0_var(--mwp-shadow-sm)] [&_svg]:text-[hsl(var(--h)_70%_26%)]"
                : "border-[color:var(--mwp-nline)] bg-[color:var(--mwp-night-3)] text-[color:var(--mwp-cream-dim)] hover:border-[hsl(var(--h)_40%_48%)] hover:text-[color:var(--mwp-cream)] active:translate-y-0.5 active:[box-shadow:0_1px_0_var(--mwp-shadow-xs)] [&_svg]:text-[hsl(var(--h)_60%_62%)]")
            }
          >
            <Icon name={c.icon} size={15} />
            <span>{t(mewCatKey(c.key, "label"))}</span>
            {ready && <span className={"font-mono text-[var(--mwp-fs-tiny)]/none [border-radius:8px_10px_9px_11px] px-[0.3125rem] py-0.5 " + (on ? "bg-[color:var(--mwp-highlight-light)] text-[color:var(--mwp-ink)]" : "bg-[var(--mwp-shadow-xs)] text-inherit")}>{n}</span>}
          </button>
        )
      })}
    </div>
  )
}
