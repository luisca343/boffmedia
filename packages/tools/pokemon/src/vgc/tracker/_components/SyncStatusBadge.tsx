"use client"

import { useVgcT } from "../../i18n";
import { Badge, Banner, Button, Icon, type IconName, type Tone } from "@boffmedia/ui"
import type { ToolSyncState } from "@boffmedia/tool-kit"
import { useTrackerSync } from "../../tracker-core/context/TrackerSyncContext"

/**
 * T5. Every state named ONCE, in a map the compiler checks.
 *
 * This file used to be a chain of `syncStatus === "idle"` comparisons -- nine
 * of them, spread across a `tone` ternary, a `title`, an icon name, an
 * animation class and the label. Nothing in it was exhaustive, so adding a
 * state to the union changed nothing here and compiled clean: the new member
 * simply fell through every branch into the red "sync error" ending. That is
 * the failure mode this repo keeps finding -- a change that looks applied and
 * is not -- and it was live in the tracker while three vocabularies drifted
 * apart.
 *
 * `Record<ToolSyncState, …>` makes the same mistake a type error. It is the
 * shape `ColeccionView` already uses for the TCG collection, which is why that
 * one did not drift.
 */

/** What one sync state looks like: a Badge tone, a glyph and a `tracker.sync.*` label. */
export interface SyncLook {
  tone: Tone
  icon: IconName
  /** The `tracker.sync.*` key for this state's label. */
  label: string
  /** The glyph turns (work in flight). Stays still under reduced motion. */
  spin?: boolean
  /** The state renders a Banner with an action instead of a chip. */
  banner?: boolean
}

/**
 * `null` means the badge does not render at all, which is deliberate for the
 * two resting states: a signed-out player has nowhere to sync to and is not
 * failing at anything, and an offline one is working from a complete local
 * store. Neither should carry a status chip, and that was the old `offline`
 * early return -- kept, but now stated per state rather than hidden in a
 * comparison at the top of the component.
 *
 * `conflict` renders a Banner rather than a chip: a chip cannot carry the
 * explanation and the refresh button that state needs.
 */
const LOOK: Record<ToolSyncState, SyncLook | null> = {
  "local-only": null,
  queued: null,
  conflict: { tone: "bad", icon: "alert", label: "conflict", banner: true },
  synced: { tone: "ok", icon: "check", label: "synced" },
  syncing: { tone: "warn", icon: "refresh", label: "syncing", spin: true },
  retrying: { tone: "warn", icon: "refresh", label: "retrying", spin: true },
  stuck: { tone: "bad", icon: "alert", label: "stuck" },
  rejected: { tone: "bad", icon: "alert", label: "error" },
}

/** The pure half of the badge: which look a sync state draws (or `null` for none). */
export function syncBadge(status: ToolSyncState): SyncLook | null {
  return LOOK[status]
}

export interface SyncStatusViewProps {
  status: ToolSyncState
  conflictMessage?: string | null
  pendingCount: number
  onRefresh: () => void
  /** A translator bound to `tools.vgc.tracker.sync`. */
  t: (key: string, values?: Record<string, string | number>) => string
}

/** Presentational half of {@link SyncStatusBadge}: state in, markup out, no context. */
export function SyncStatusView({ status, conflictMessage, pendingCount, onRefresh, t }: SyncStatusViewProps) {
  const look = syncBadge(status)
  if (!look) return null

  if (look.banner) {
    return (
      <Banner
        tone={look.tone}
        icon={look.icon}
        title={t(look.label)}
        className="max-w-[22rem] shadow-[var(--shadow)]"
        actions={
          <Button size="sm" voice="quiet" onClick={onRefresh} className="self-center">
            {t("refreshFromCloud")}
          </Button>
        }
      >
        {conflictMessage ?? t("conflictHint")}
      </Banner>
    )
  }

  const label = t(look.label)

  return (
    <div className="inline-flex select-none items-center gap-2" title={label}>
      <Badge tone={look.tone} size="lg">
        <Icon name={look.icon} size={12} className={look.spin ? "animate-spin motion-reduce:animate-none" : undefined} />
        <span>{label}</span>
        {/* What the device still owes the server. "Saved" with a silent queue
            behind it is the kind of half-truth that gets found out later. */}
        {pendingCount > 0 && (
          <span className="border-l border-solid border-line-2 pl-1.5 opacity-80">
            {t("pending", { count: pendingCount })}
          </span>
        )}
      </Badge>
      {/* A dead queue must offer the way out of itself, or `stuck` is just a
          nicer word for "stuck forever". */}
      {status === "stuck" && (
        <Button size="sm" voice="quiet" onClick={onRefresh}>
          {t("retry")}
        </Button>
      )}
    </div>
  )
}

export function SyncStatusBadge() {
  const t = useVgcT("tracker.sync")
  const { syncStatus, conflictMessage, refreshNow, pendingCount } = useTrackerSync()
  return (
    <SyncStatusView
      status={syncStatus}
      conflictMessage={conflictMessage}
      pendingCount={pendingCount}
      onRefresh={() => void refreshNow()}
      t={t}
    />
  )
}
