import * as React from "react"

/** A whole-screen state: an empty bay with its painted number, what is going on, and the way out when there is one. */
export function GarageNotice({ sign, title, body, action, busy = false }: { sign?: string; title: string; body: string; action?: React.ReactNode; busy?: boolean }) {
  return (
    <main className="gj-notice" role={busy ? "status" : undefined} aria-busy={busy || undefined}>
      <div aria-hidden className="gj-empty-bay">
        <svg viewBox="0 0 600 220">
          <path d="M120 20L20 210M480 20L580 210M120 20H480" />
        </svg>
        {sign ? <b>{sign}</b> : null}
      </div>
      <h2>{title}</h2>
      <p>{body}</p>
      {action}
    </main>
  )
}
