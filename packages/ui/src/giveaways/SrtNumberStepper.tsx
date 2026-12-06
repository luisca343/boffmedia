"use client"

import * as React from "react"
import { cn } from "../cn"
import { Icon } from "../primitives/icon"
import { useGiveawaysT } from "./i18n"

export interface SrtNumberStepperProps {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  size?: "sm" | "md"
  lessLabel?: string
  moreLabel?: string
  accent?: boolean
}

export function SrtNumberStepper({ value, onChange, min = 1, max = 99, size = "md", lessLabel, moreLabel, accent }: SrtNumberStepperProps) {
  const t = useGiveawaysT()
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)))
  const btnSize = size === "sm" ? "w-6" : "w-control-sm"
  const iconSize = size === "sm" ? 13 : 15
  const textClass = size === "sm" ? "text-11" : "text-12"
  const minWidthClass = size === "sm" ? "min-w-6" : "min-w-8"
  const btnClass = cn(
    "grid h-full place-items-center text-txt-muted transition-colors enabled:hover:bg-accent-soft enabled:hover:text-accent focus-inset disabled:opacity-disabled disabled:cursor-not-allowed",
    btnSize,
  )

  return (
    <div className="inline-flex h-control-sm items-center border border-solid border-line-2 bg-panel-2">
      <button type="button" aria-label={lessLabel ?? t("stepper.less")} disabled={value <= min} onClick={() => set(value - 1)} className={btnClass}>
        <Icon name="minus" size={iconSize} />
      </button>
      <span className={cn("grid h-full place-items-center border-x border-solid border-line-2 px-1 text-center font-mono font-semibold leading-none tabular-nums", minWidthClass, textClass, accent ? "text-accent" : "text-txt")}>
        {value}
      </span>
      <button type="button" aria-label={moreLabel ?? t("stepper.more")} disabled={value >= max} onClick={() => set(value + 1)} className={btnClass}>
        <Icon name="plus" size={iconSize} />
      </button>
    </div>
  )
}
