"use client"

import type { ReactNode } from "react"
import { Button, Icon, type IconName } from "./ui"

export interface StateScreenProps {
  icon: IconName
  title: string
  body?: ReactNode
  /** `bad` for failures (rose), `neutral` for empty and signed-out states. */
  tone?: "neutral" | "bad"
  action?: { label: string; onClick: () => void; icon?: IconName }
  className?: string
}

const TONE = {
  neutral: "border-pc-line-strong bg-white/[.04] text-pc-accent",
  bad: "border-pc-bad/40 bg-pc-bad/[.12] text-pc-bad",
} as const

/** One block for every honest state: signed out, empty, error. Icon, title, why, one action. */
export function StateScreen({ icon, title, body, tone = "neutral", action, className = "" }: StateScreenProps) {
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.125rem] p-6 text-center font-pc text-pc-fg ${className}`}
    >
      <div className={`flex h-[5.25rem] w-[5.25rem] items-center justify-center rounded-[22px] border ${TONE[tone]}`}>
        <Icon name={icon} size={40} />
      </div>
      <div className="max-w-[22rem]">
        <h2 className="mb-1.5 font-pc-display text-[1.1875rem] font-bold">{title}</h2>
        {body && <p className="text-[0.84375rem] text-pc-fg-muted">{body}</p>}
      </div>
      {action && (
        <Button variant="accent" onClick={action.onClick}>
          {action.icon && <Icon name={action.icon} size={15} />}
          {action.label}
        </Button>
      )}
    </div>
  )
}
