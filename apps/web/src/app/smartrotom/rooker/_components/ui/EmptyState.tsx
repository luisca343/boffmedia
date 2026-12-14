import type { ReactNode } from "react"
import { Icon, type IconName } from "./Icon"

/**
 * The nest is empty.
 *
 * Rooker ships with no fabricated content — the feed genuinely starts at zero and real
 * players fill it — so this is not an edge case, it is the app's first screen. It says
 * what to do next rather than apologising.
 */
export interface EmptyStateProps {
  icon?: IconName
  title: string
  body?: string
  action?: ReactNode
}

export function EmptyState({ icon = "feather", title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-7 py-12 text-center rkq-sheet:px-5 rkq-sheet:py-6">
      <span className="mb-1.5 grid h-[4.5rem] w-[4.5rem] place-items-center rounded-[1.25rem] border border-rk-line bg-rk-card text-rk-accent-ink rkq-sheet:h-[3.25rem] rkq-sheet:w-[3.25rem] rkq-sheet:rounded-[0.875rem]">
        <Icon name={icon} size={36} />
      </span>
      <h3 className="font-rk-display text-[1.25rem] font-extrabold leading-tight text-rk-fg">{title}</h3>
      {body && <p className="max-w-[21.25rem] text-rk-fg-muted">{body}</p>}
      {action && <div className="mt-2.5">{action}</div>}
    </div>
  )
}
