import * as React from "react"

/** A state of the whole section: what is going on and, when there is one, the way out. */
export function Notice({ title, body, busy = false, children }: { title: string; body: string; busy?: boolean; children?: React.ReactNode }) {
  return (
    <section className="gp-card" role={busy ? "status" : undefined} aria-busy={busy || undefined}>
      <h2>{title}</h2>
      <p>{body}</p>
      {children}
    </section>
  )
}
