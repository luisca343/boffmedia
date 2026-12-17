"use client"

import type { ReactNode } from "react"
import { cx } from "@/app/smartrotom/gobierno/_components/boletin/controls"

/**
 * The workspace shared by the nine Red viaria views, as the 84 prototype draws it at 1480 wide: a section bar
 * (optional serif title, selector and actions), the plan on the left with its legend under it, and a 420 px
 * inspector on the right whose body scrolls while its action bar stays fixed. The status line sits under both.
 */
export function ViewFrame({
  title,
  sectionTitle,
  header,
  body,
  footer,
  inspector,
  bar,
  inspectorLabel,
  status,
  className,
}: {
  title: string
  /** The serif title of the section bar, as the 84 names it. Omitted = the bar holds only the controls. */
  sectionTitle?: string
  header?: ReactNode
  body: ReactNode
  /** Under the plan: the legend. */
  footer?: ReactNode
  inspector: ReactNode
  /** The fixed action bar of the inspector. */
  bar?: ReactNode
  inspectorLabel: string
  /** The status line under the workspace: counts, version, and any real action. */
  status?: ReactNode
  className?: string
}) {
  return (
    <div className={cx("flex min-h-0 flex-1 flex-col", className)}>
      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section aria-label={title} className="flex min-h-[360px] min-w-0 flex-col" style={{ background: "var(--g)" }}>
          <div className="flex flex-wrap items-center gap-3 px-5" style={{ minHeight: 62, borderBottom: "1px solid var(--h)" }}>
            {sectionTitle && (
              <h2 className="h2" style={{ fontSize: 30, margin: 0, marginRight: 8 }}>
                {sectionTitle}
              </h2>
            )}
            {header}
          </div>
          <div className="relative min-h-[260px] flex-1" style={{ background: "var(--p)" }}>
            {body}
          </div>
          {footer && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4" style={{ minHeight: 42, borderTop: "1px solid var(--h)", background: "var(--p)" }}>
              {footer}
            </div>
          )}
        </section>
        <aside aria-label={inspectorLabel} className="det" style={{ borderLeft: "1px solid var(--h)" }}>
          <div className="bd scroll" style={{ padding: "22px 24px" }}>
            {inspector}
          </div>
          {bar && (
            <div className="bar" style={{ padding: "14px 24px", minHeight: 0, borderTop: "1px solid var(--h)" }}>
              {bar}
            </div>
          )}
        </aside>
      </div>
      {status && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5" style={{ minHeight: 48, borderTop: "1px solid var(--h)", background: "var(--g)" }}>
          {status}
        </div>
      )}
    </div>
  )
}
