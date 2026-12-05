"use client"

import * as React from "react"
import { Icon, useShowMore } from "@boffmedia/ui"
import type { CatalogSearchConsoleResult, FileDownloadStatus, GameFileEntry } from "../api"
import { CONSOLES } from "../shared/consoles"
// Shared with the sibling catalogue tool — see `src/shared/catalog-chips`.
import { MFR_DOT } from "../shared/catalog-chips"
export { MFR_DOT, MFR_ORDER, ConsoleChip, RegionChip } from "../shared/catalog-chips"

/* ── selectable file row ──────────────────────────────────────────────────── */
export function MyFileRow({
  name, size, selected, downloaded, downloadedLabel, onToggle,
}: {
  name: string
  size: string
  selected: boolean
  downloaded: boolean
  downloadedLabel: string
  onToggle: () => void
}) {
  return (
    <div
      role="checkbox"
      aria-checked={selected}
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault()
          onToggle()
        }
      }}
      className={
        "focus-inset flex cursor-pointer items-center gap-[0.75rem] border-t border-[color-mix(in_srgb,var(--line)_60%,transparent)] px-[0.875rem] py-[0.5625rem] transition-colors " +
        (selected ? "bg-accent-soft" : downloaded ? "bg-ok-soft" : "hover:bg-panel-2")
      }
    >
      <span
        className={
          "grid h-[0.9375rem] w-[0.9375rem] flex-none place-items-center border transition-colors " +
          (selected ? "border-accent bg-accent text-accent-ink" : "border-line-2 bg-base-2 text-transparent")
        }
        aria-hidden
      >
        <Icon name="check" size={11} />
      </span>
      <span className={"min-w-0 flex-1 truncate font-body text-13 " + (downloaded ? "text-ok" : "text-txt")} title={name}>
        {name}
      </span>
      {downloaded && <Icon name="database" size={13} className="flex-none text-ok" aria-label={downloadedLabel} />}
      <span className="w-[6rem] flex-none text-right font-mono text-11 text-txt-dim">{size}</span>
    </div>
  )
}

/* ── multi-console selectable group (collapsible) ─────────────────────────── */
export function MyConsoleGroup({
  result, groupSelected, downloadedSet, gamesLabel, selectedLabel, selectAllLabel, deselectAllLabel, downloadedLabel,
  onToggle, onToggleAll, defaultOpen = true,
}: {
  result: CatalogSearchConsoleResult
  groupSelected: Set<string>
  downloadedSet: Set<string>
  gamesLabel: (n: number) => string
  selectedLabel: (n: number) => string
  selectAllLabel: (n: number) => string
  deselectAllLabel: string
  downloadedLabel: string
  onToggle: (name: string) => void
  onToggleAll: () => void
  defaultOpen?: boolean
}) {
  const [open, setOpen] = React.useState(defaultOpen)
  // A scraped console directory can hold thousands of ROMs — window the rows.
  const { visible, hasMore, remaining, showMore, reset } = useShowMore(result.files, 100)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => { reset() }, [result.consoleKey, result.count])
  const mfr = CONSOLES[result.consoleKey]?.manufacturer
  const color = mfr ? MFR_DOT[mfr] : "var(--muted)"
  const localFilename = (file: GameFileEntry) => decodeURIComponent(file.link.split("/").pop() ?? file.name)
  const allSelected = result.files.length > 0 && result.files.every((f) => groupSelected.has(f.name))

  return (
    <div className="overflow-hidden border border-line bg-panel">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-[0.75rem] border-b border-line bg-panel-2 px-[1rem] py-[0.75rem] text-left transition-colors hover:bg-[color-mix(in_srgb,var(--panel-2)_70%,var(--panel))]"
      >
        <span className="h-[0.5625rem] w-[0.5625rem] flex-none rounded-[2px]" style={{ background: color }} />
        <span className="font-display text-15 font-bold not-italic uppercase tracking-text" style={{ color }}>
          {result.consoleLabel}
        </span>
        <span className="ml-auto inline-flex flex-none items-center border border-line-2 bg-base-2 px-[0.5rem] py-[0.25rem] font-mono text-10 font-semibold uppercase tracking-display text-txt-muted">
          {gamesLabel(result.count)}
        </span>
        {groupSelected.size > 0 && (
          <span className="inline-flex flex-none items-center border border-accent-line bg-accent-soft px-[0.5rem] py-[0.25rem] font-mono text-10 font-semibold uppercase tracking-display text-accent">
            {selectedLabel(groupSelected.size)}
          </span>
        )}
        <Icon name={open ? "chevronDown" : "chevronRight"} size={16} className="flex-none text-txt-dim" />
      </button>
      {open && (
        <div>
          <div className="flex items-center gap-[0.625rem] border-b border-line bg-[color-mix(in_srgb,var(--panel-2)_50%,var(--panel))] px-[0.875rem] py-[0.5rem]">
            <button
              type="button"
              onClick={onToggleAll}
              className="inline-flex items-center gap-[0.375rem] font-mono text-10 font-semibold uppercase tracking-display text-txt-muted transition-colors hover:text-txt"
            >
              <Icon name={allSelected ? "x" : "check"} size={12} />
              {allSelected ? deselectAllLabel : selectAllLabel(result.files.length)}
            </button>
          </div>
          {visible.map((f) => (
            <MyFileRow
              key={f.name}
              name={f.name}
              size={f.size}
              selected={groupSelected.has(f.name)}
              downloaded={downloadedSet.has(localFilename(f))}
              downloadedLabel={downloadedLabel}
              onToggle={() => onToggle(f.name)}
            />
          ))}
          {hasMore && (
            <button
              type="button"
              onClick={showMore}
              className="flex w-full items-center justify-center gap-[0.5rem] border-t border-[color-mix(in_srgb,var(--line)_60%,transparent)] bg-panel-2 px-[1rem] py-[0.625rem] font-mono text-11 font-semibold uppercase tracking-display text-txt-muted transition-colors hover:text-txt"
            >
              <Icon name="chevronDown" size={14} />
              {gamesLabel(remaining)}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/* ── per-file download status ─────────────────────────────────────────────── */
const STATUS: Record<FileDownloadStatus, { icon: Parameters<typeof Icon>[0]["name"]; cls: string; spin?: boolean }> = {
  pending: { icon: "clock", cls: "text-txt-dim" },
  downloading: { icon: "refresh", cls: "text-signal", spin: true },
  downloaded: { icon: "check", cls: "text-ok" },
  skipped: { icon: "swap", cls: "text-warn" },
  failed: { icon: "x", cls: "text-bad" },
  // Warn, not bad: a stall is a dead mirror the user can simply try again,
  // which is a different message from an error they have to read.
  stalled: { icon: "alert", cls: "text-warn" },
  // Dim, not red: nothing went wrong, the user asked for this.
  cancelled: { icon: "minus", cls: "text-txt-dim" },
}

export function MyStatusIcon({ status }: { status: FileDownloadStatus }) {
  const s = STATUS[status]
  return <Icon name={s.icon} size={14} className={s.cls + " flex-none" + (s.spin ? " animate-spin motion-reduce:animate-none" : "")} />
}
