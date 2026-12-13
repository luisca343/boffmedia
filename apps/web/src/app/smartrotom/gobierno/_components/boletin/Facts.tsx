import type { ReactNode } from "react"

/** A labelled block of a detail pane (the kit's `.sec`): a mono kicker over free content. */
export function Section({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <div className="sec">
      <div className="kick">{kicker}</div>
      {children}
    </div>
  )
}

/** Key facts of a case in a 4-column grid (2 at the narrow window, 2 on a phone). */
export function Facts({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="facts" style={{ margin: 0 }}>
      {items.map((f) => (
        <div key={f.label}>
          <dt className="kick">{f.label}</dt>
          <dd className="v" style={{ margin: 0 }}>
            {f.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
