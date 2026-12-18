import { listTools, useToolAccessView, getToolHost } from "@boffmedia/tool-kit"
import { Icon, isIconName, type IconName } from "@boffmedia/ui"
import { useEffect, useState } from "react"

import { useLocale, useT } from "../../i18n"
import { loadChangelog } from "../../services/changelog"
import { useApp } from "../../state/app"
import { ToolIcon } from "../ToolIcon"
import { GameArt } from "../GameArt"

const BUTTON_SIZE = 64
const ITEM_SIZE = 40
/** Sections read heavier than utilities on purpose: they are the app's top
 *  level, and same-weight glyphs made Tools look like a sibling of Settings. */

const UTILITY_ICON = 16

function RailButton({
  active,
  icon,
  size,
  label,
  onClick,
  children,
  tool,
}: {
  active: boolean
  icon: IconName
  size: number
  label: string
  onClick: () => void
  children?: React.ReactNode
  tool?: { id: string; iconSrc?: string }
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center justify-center rounded transition-colors ${
        active ? "bg-panel text-accent" : "text-txt-muted hover:bg-surface-bright hover:text-txt"
      }`}
      style={{ width: `${ITEM_SIZE}px`, height: `${ITEM_SIZE}px` }}
      title={label}
      aria-label={label}
    >
      {active && <div className="absolute inset-y-0 left-0 w-1 rounded-l bg-accent-bright" />}
      <div className="relative">
        {tool ? (
          <ToolIcon id={tool.id} src={tool.iconSrc} icon={icon} size={size} />
        ) : (
          <Icon name={icon} size={size} />
        )}
        {children}
      </div>
    </button>
  )
}

function ChangelogRailButton({
  active,
  go,
  hasSession,
  offline,
  accountId,
}: {
  active: boolean
  go: () => void
  hasSession: boolean
  offline: boolean
  accountId: number | null
}) {
  const t = useT("shell")
  const locale = useLocale()
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    let live = true
    const refresh = () => {
      if (!hasSession || offline) {
        setUnreadCount(0)
        return
      }
      void loadChangelog(locale, accountId).then((result) => {
        if (live) setUnreadCount(result.data?.unreadCount ?? 0)
      })
    }
    refresh()
    window.addEventListener("boffmedia:changelog-seen", refresh)
    return () => {
      live = false
      window.removeEventListener("boffmedia:changelog-seen", refresh)
    }
  }, [accountId, hasSession, offline, locale])

  return (
    <RailButton active={active} icon="book" size={UTILITY_ICON} label={t("navChangelog")} onClick={go}>
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-10 font-bold text-white">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </RailButton>
  )
}

/**
 * The full vertical navigation rail. Always rendered, signed in or not.
 * Top: the app's sections (Play, Tools). Bottom: the game-running indicator,
 * Logs, Settings, a divider and the account chip.
 */
export function AppRail() {
  const t = useT("appRail")
  const st = useT("shell")
  const { view, go, game, logs, hasSession, offline, boffAccount, packs, selectedPackId } = useApp()
  const { roles, access } = useToolAccessView()
  const root = useT()
  const [ids, setIds] = useState<string[]>([])
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem("app:recentTools") ?? "[]")
      if (Array.isArray(data)) setIds(data.slice(0, 3))
    } catch {
      /* optional storage */
    }
  }, [view])
  const tools =
    import.meta.env.MODE === "launcher"
      ? []
      : listTools({ roles, access }).filter(
          (tool) => tool.requiredCapabilities?.every((c) => c in getToolHost()) ?? true,
        )
  const errorCount = logs.filter((l) => l.level === "error").length
  const recent = packs
    .filter((p) => p.lastPlayed)
    .sort((a, b) => b.lastPlayed!.localeCompare(a.lastPlayed!))
    .slice(0, 5)
  return (
    <nav
      data-theme="dark"
      className="flex h-full shrink-0 flex-col items-center overflow-y-auto border-r border-line bg-base-deep py-2"
      style={{ width: BUTTON_SIZE }}
      aria-label={t("navLabel")}
    >
      {recent.map((entry) => (
        <button
          key={entry.pack.id}
          title={entry.pack.name}
          aria-label={entry.pack.name}
          aria-current={view === "pack" && selectedPackId === entry.pack.id ? "page" : undefined}
          onClick={() => go("pack", entry.pack.id)}
          className="relative my-1 size-11 shrink-0 hover:brightness-125"
        >
          <span className="block size-full">
            <GameArt entry={entry} icon />
          </span>
          {selectedPackId === entry.pack.id && view === "pack" && (
            <span className="absolute inset-y-0 -left-2.5 w-1 bg-accent" />
          )}
          {game.kind === "running" && game.packId === entry.pack.id && (
            <span className="absolute bottom-0 right-0 size-2 bg-ok" />
          )}
          {entry.state.kind === "installing" && (
            <span
              className="absolute bottom-0 left-0 h-1 bg-accent"
              style={{ width: entry.state.progress.fraction * 100 + "%" }}
            />
          )}
        </button>
      ))}
      {ids.map((id) => {
        const tool = tools.find((t) => t.id === id)
        return tool ? (
          <RailButton
            key={id}
            active={false}
            icon={isIconName(tool.icon) ? tool.icon : "wrench"}
            tool={tool}
            size={24}
            label={root(tool.titleKey)}
            onClick={() => go("tool", undefined, { toolId: id })}
          />
        ) : null
      })}
      <div className="min-h-3 flex-1" />
      <ChangelogRailButton
        active={view === "changelog"}
        go={() => go("changelog")}
        hasSession={hasSession}
        offline={offline}
        accountId={boffAccount?.id ?? null}
      />

      {/* Utilities. Same positions they have always occupied, so muscle memory
          survives the filter block leaving. */}
      <RailButton
        active={view === "logs"}
        icon="list"
        size={UTILITY_ICON}
        label={st("navLogs")}
        onClick={() => go("logs")}
      >
        {errorCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-bad text-10 font-bold text-white">
            {errorCount > 9 ? "9+" : errorCount}
          </span>
        )}
      </RailButton>

      <RailButton
        active={view === "settings"}
        icon="sliders"
        size={UTILITY_ICON}
        label={st("navSettings")}
        onClick={() => go("settings")}
      />
    </nav>
  )
}
