import type { ReactNode } from "react"

export interface TimelineEntry {
  id: string
  when: string
  who: string
  text: ReactNode
}

/** The diligencias log of a case: when, who, what. Stacks to one column on a phone. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <div role="list">
      {entries.map((e) => (
        <div key={e.id} className="log" role="listitem">
          <span className="wn">{e.when}</span>
          <span className="gb-b">{e.who}</span>
          <span>{e.text}</span>
        </div>
      ))}
    </div>
  )
}
