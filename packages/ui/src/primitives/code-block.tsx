"use client"

import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { CAPTION } from "./caption"
import { CopyButton } from "./copy-button"
import { Icon } from "./icon"

export interface CodeBlockProps {
  lines: string[] | string
  label?: React.ReactNode
  copyText?: string
  scan?: boolean
  tone?: "accent"
  actions?: React.ReactNode
  className?: string
}

export function CodeBlock({ lines, label, copyText, scan = false, tone, actions, className }: CodeBlockProps) {
  const t = useT()
  const arr = Array.isArray(lines) ? lines : String(lines || "").split("\n")
  const text = copyText != null ? copyText : arr.join("")
  return (
    <div
      // Always-dark surface (--bg-deep stays black in light): scope the dark
      // tokens here so the header label and copy button stay readable in light.
      data-theme="dark"
      className={cn(
        "border border-solid border-line-2 bg-base-deep",
        // No `overflow-hidden`: the `.cut-corner` clip already clips descendants,
        // and overflow would trim the chamfer stroke off its own corner.
        "cut-corner cut-corner-edge corner-12 [--cut-line:var(--line-2)]",
        className,
      )}
    >
      {(label || copyText != null) && (
        <div className="flex items-center gap-2 py-2 px-3 border-b border-solid border-[color-mix(in_srgb,var(--line-2)_60%,transparent)] bg-[color-mix(in_srgb,var(--panel)_40%,transparent)]">
          {label && (
            <span className={cn("inline-flex items-center gap-[0.375rem] text-txt-muted", CAPTION)}>
              <Icon name="code" size={13} />
              {label}
            </span>
          )}
          <span className="ml-auto" aria-hidden="true" />
          {actions}
          <CopyButton
            text={text}
            aria-label={t("copyCode")}
            // The header sits on a translucent panel wash over --bg-deep.
            className="[--cut-fill:color-mix(in_srgb,var(--panel)_40%,var(--bg-deep))]"
          />
        </div>
      )}
      <div
        className={cn(
          "relative py-4 px-[1.125rem] font-mono text-18 font-bold leading-[1.7] tracking-spread break-all",
          tone === "accent" ? "text-accent-bright" : "text-txt",
        )}
      >
        {scan && (
          <span
            aria-hidden="true"
            className="absolute left-0 right-0 top-0 h-control-sm pointer-events-none [background:linear-gradient(180deg,color-mix(in_srgb,var(--accent)_22%,transparent),transparent)] animate-[bm-scan_1.4s_ease-in-out_infinite] motion-reduce:hidden"
          />
        )}
        {arr.map((l, i) => (
          <div key={i} className="whitespace-pre">
            {l}
          </div>
        ))}
      </div>
    </div>
  )
}
