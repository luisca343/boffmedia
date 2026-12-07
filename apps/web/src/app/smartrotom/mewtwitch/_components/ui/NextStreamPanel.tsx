import { cx } from "./cx"
import { Label } from "./Label"
import { Panel } from "./Panel"

interface NextStreamPanelProps {
  /** "Próximo directo". */
  label: string
  /** Day and time in the viewer's locale, shown in mono. */
  when: string
  title: string
  /** "Suele emitir <días> a las <hora>", only when the schedule repeats. */
  usualSlot?: string
  className?: string
}

/** The channel page's next stream: a pending-tone panel, no pulse, no glow. */
export function NextStreamPanel({ label, when, title, usualSlot, className }: NextStreamPanelProps) {
  return (
    <Panel tone="pending" as="section" className={cx("p-4", className)}>
      <Label as="h2">{label}</Label>
      <p className="mb-0 mt-2 font-mtw-mono text-mtw-name text-mtw-ink">{when}</p>
      <p className="mb-0 mt-1 font-mtw text-mtw-h3 text-mtw-ink">{title}</p>
      {usualSlot ? <p className="mb-0 mt-2 font-mtw text-mtw-meta text-mtw-ink-2">{usualSlot}</p> : null}
    </Panel>
  )
}
