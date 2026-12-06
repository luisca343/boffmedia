"use client"

import * as React from "react"
import { Icon, SkeletonStack, useShowMore, cn, CAPTION_11, CAPTION } from "@boffmedia/ui"
import { openUrl } from "@boffmedia/tool-kit"
import type { SearchConsoleResult } from "../api"
import { serveFileUrl } from "../api"
import { useToolT, MISC_NS } from "../i18n"
import { CONSOLES } from "../shared/consoles"
// Shared with the sibling catalogue tool — see `src/shared/catalog-chips`.
import { MFR_DOT } from "../shared/catalog-chips"
export { MFR_DOT, MFR_ORDER, ConsoleChip, RegionChip } from "../shared/catalog-chips"

/* ── file row ─────────────────────────────────────────────────────────────── */
function FileRow({ consoleKey, filename, size, downloadLabel }: { consoleKey: string; filename: string; size: string; downloadLabel: string }) {
  return (
    <div className="flex items-center gap-[0.875rem] border-t border-[color-mix(in_srgb,var(--line)_60%,transparent)] px-[0.875rem] py-[0.5625rem] transition-colors hover:bg-panel-2">
      <span className="min-w-0 flex-1 truncate font-body text-13 text-txt" title={filename}>
        {filename}
      </span>
      <span className="w-[6rem] flex-none text-right font-mono text-11 text-txt-dim">{size}</span>
      {/* A button, not an anchor: the launcher's page sits on `tauri://localhost`,
          where there is no browser download to trigger. `openUrl` hands the url
          to the host instead — the browser's own download on the web, the system
          browser in the launcher — and the endpoint's
          `Content-Disposition: attachment` does the rest. Nothing is lost: the
          `download` attribute this replaces was already being ignored, because
          the API is a different origin. */}
      <button
        type="button"
        onClick={() => openUrl(serveFileUrl(consoleKey, filename))}
        className={cn(CAPTION, "cut cut-edge-slant hover:[--cut-line:var(--accent-line)] [--cut-line:var(--line-2)] slant-8 inline-flex flex-none items-center gap-[0.375rem] border border-line-2 bg-panel-2 px-[0.625rem] py-[0.375rem] font-semibold text-txt transition-colors hover:border-accent-line hover:text-accent focus-edge")}
      >
        <Icon name="download" size={13} />
        {downloadLabel}
      </button>
    </div>
  )
}

/* ── console result group (collapsible) ───────────────────────────────────── */

/**
 * Rows rendered per expanded console before "show more" (audit T8).
 *
 * MEASURED: nothing bounds this list at any layer. `myrient.service.ts` returns
 * `files: filtered` with no cap, and a single console directory in the Myrient
 * archive holds thousands of ROMs — so expanding one group could mount several
 * thousand `FileRow`s at once, and every re-render walks all of them.
 *
 * The window is what the TCG card grid already does (`CartasView`, PAGE = 60):
 * a slice plus a "show more", rather than a virtualizer. It costs no dependency
 * and no measurement of row heights, and the finding's own advice is to
 * virtualize only where a list is genuinely huge — which cannot be established
 * for a scraped directory whose size is not known until it is fetched.
 */
const FILES_PAGE = 100

export function ConsoleGroup({ result, filesLabel, downloadLabel, defaultOpen = true }: { result: SearchConsoleResult; filesLabel: (n: number) => string; downloadLabel: string; defaultOpen?: boolean }) {
  const [open, setOpen] = React.useState(defaultOpen)
  const { visible, hasMore, remaining, showMore, reset } = useShowMore(result.files, FILES_PAGE)
  // A new search reuses this component for a different console; without this the
  // previous group's expanded window would carry over to the new results.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => { reset() }, [result.consoleKey, result.count])
  const mfr = CONSOLES[result.consoleKey]?.manufacturer
  const color = mfr ? MFR_DOT[mfr] : "var(--muted)"
  return (
    <div className="overflow-hidden border border-line bg-panel">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-[0.75rem] border-b border-line bg-panel-2 px-[1rem] py-[0.75rem] text-left transition-colors hover:bg-[color-mix(in_srgb,var(--panel-2)_70%,var(--panel))]">
        <span className="h-[0.5625rem] w-[0.5625rem] flex-none rounded-[2px]" style={{ background: color }} />
        <span className="font-display text-15 font-bold not-italic uppercase tracking-text" style={{ color }}>
          {result.consoleLabel}
        </span>
        <span className={cn(CAPTION, "ml-auto inline-flex flex-none items-center border border-line-2 bg-base-2 px-[0.5rem] py-[0.25rem] font-semibold text-txt-muted")}>
          {filesLabel(result.count)}
        </span>
        <Icon name={open ? "chevronDown" : "chevronRight"} size={16} className="flex-none text-txt-dim" />
      </button>
      {open && (
        <div>
          {visible.map((f) => (
            <FileRow key={f.filename} consoleKey={result.consoleKey} filename={f.filename} size={f.size} downloadLabel={downloadLabel} />
          ))}
          {hasMore && (
            <button
              type="button"
              onClick={showMore}
              className={cn(CAPTION_11, "flex w-full items-center justify-center gap-[0.5rem] border-t border-[color-mix(in_srgb,var(--line)_60%,transparent)] bg-panel-2 px-[1rem] py-[0.625rem] font-semibold text-txt-muted transition-colors hover:text-txt")}
            >
              <Icon name="chevronDown" size={14} />
              {filesLabel(remaining)}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/* ── skeleton group (loading catalogue) ──────────────────────────────────── */
export function SkeletonGroup() {
  const t = useToolT(MISC_NS)
  return <SkeletonStack rows={5} h={40} gap={6} label={t("states.loading")} />
}
