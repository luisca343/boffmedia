"use client"

import * as React from "react"
import { CopyButton, Icon } from "../primitives"

export interface SrtSeedTagProps {
  seed: string
  copyLabel: string
  copiedLabel: string
  seedLabel: string
}

export function SrtSeedTag({ seed, copyLabel, copiedLabel, seedLabel }: SrtSeedTagProps) {
  return (
    <span className="inline-flex items-center gap-[0.5625rem] border border-line-2 bg-panel-2 py-1 pl-[0.6875rem] pr-1 font-mono text-11 font-medium tracking-display text-txt-muted">
      <Icon name="lock" size={13} className="flex-none text-info" />
      {seedLabel} <code className="font-semibold text-accent">#{seed}</code>
      {/* The default onError toasts the translated "couldn't copy" message. */}
      <CopyButton text={seed} label={copyLabel} copiedLabel={copiedLabel} className="ml-1" />
    </span>
  )
}
