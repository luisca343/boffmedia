"use client"

import * as React from "react"
import { cn } from "@boffmedia/ui"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { MewBar } from "../MewBar"
import { MewButton, MewState } from "../mew-kit"
import { mewTextureSrc } from "../mew-art"
import { MewBrowse } from "./MewBrowse"
import { MewClasses } from "./MewClasses"
import { MewRun } from "./MewRun"
import { MewSheet, MewSheetHint } from "./MewSheet"
import { useMewCodex } from "./useMewCodex"

/**
 * Mewgenics «papel y tinta». Orchestrator: the cabinet bar, the area on the
 * desk and, beside it, the sheet of whatever entry is open. Below 1020px of
 * tool width the sheet takes the desk's place (container query in the skin).
 */
export function MewCodex() {
  const t = useToolT(MEWGENICS_NS)
  const codex = useMewCodex()
  const { ready, error, area, sel, codexRef } = codex
  const [chromeH, setChromeH] = React.useState(67)
  const barRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!barRef.current) return
    const observer = new ResizeObserver(() => setChromeH(barRef.current?.offsetHeight ?? 67))
    observer.observe(barRef.current)
    return () => observer.disconnect()
  }, [])

  const grainUrl = React.useMemo(() => mewTextureSrc("largegrain"), [ready])
  const withPanel = !!sel || area === "codex"

  return (
    <div
      ref={codexRef}
      // -1: focusable by script, never by Tab, so the scoped key bindings hear
      // a sheet opened without a click (deep link, keyboard paging).
      tabIndex={-1}
      className="mew-skin mp"
      style={{ "--mew-chrome-h": `${chromeH}px`, ...(grainUrl ? { "--mwp-grain": `url("${grainUrl}")` } : {}) } as React.CSSProperties}
    >
      <div className="mp-frame">
        <MewBar ref={barRef} area={area} onPick={codex.pickArea} ready={ready} />
        {error ? (
          <div className="mp-work">
            <MewState
              icon="alert"
              alert
              title={t("error.title")}
              lead={t("error.lead")}
              action={<MewButton variant="mustard" onClick={() => window.location.reload()}>{t("error.retry")}</MewButton>}
            />
          </div>
        ) : !ready ? (
          <div className="mp-work">
            <div className="mp-main">
              <span className="mp-cap" role="status">{t("loading")}</span>
              <div className="mp-grid" aria-hidden>{Array.from({ length: 36 }, (_, i) => <div key={i} className="mp-skel" />)}</div>
            </div>
          </div>
        ) : (
          <div className={cn("mp-work", withPanel && "mp-with-panel", sel && "mp-has-rec")}>
            <div className="mp-main">
              {area === "codex" ? <MewBrowse codex={codex} /> : area === "classes" ? <MewClasses codex={codex} /> : <MewRun codex={codex} />}
            </div>
            {withPanel && (
              <aside className="mp-side" aria-label={t("fiche.panel")}>
                {sel ? <MewSheet key={`${sel.cat}:${sel.id}`} codex={codex} sel={sel} /> : <MewSheetHint />}
              </aside>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
