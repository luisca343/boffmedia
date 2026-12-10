"use client"
import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { RefreshCwIcon } from "@boffmedia/ui"
import { Button } from "./ui"
import { VoiceLine } from "./VoiceLine"

// The Estado screens keep the device layout: the band stays above, the voice line says the state
// with the eyes, and the recovery action sits in the board area where the content would be. No
// centred card, no mascot. Loading is skeleton rows that never move; a failed load is never drawn
// as an empty list.

export function SkeletonRows({ rows = 8, label }: { rows?: number; label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col divide-y divide-pk-ln-1 border-y border-pk-ln-1">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 py-3.5">
          <i className="pk-sk block h-3.5 w-40" />
          <i className="pk-sk block h-3 flex-1" />
          <i className="pk-sk block h-3 w-8" />
        </div>
      ))}
    </div>
  )
}

/**
 * One state as the voice says it: `title` is the sentence, `hint` the one line under it, `action` the
 * way out (Reintentar, or a link back to Inicio where retrying cannot help). An error shuts the eyes.
 */
export function ScreenMessage({
  title,
  hint,
  action,
  tone = "empty",
}: {
  title: string
  hint?: string
  action?: ReactNode
  tone?: "empty" | "error"
}) {
  return (
    <div className="flex flex-col items-start gap-2 border-y border-pk-ln-1 py-5">
      <VoiceLine state={tone === "error" ? "shut" : "normal"} role={tone === "error" ? "alert" : "status"}>
        {title}
      </VoiceLine>
      {hint && <p className="m-0 pl-[1.625rem] text-[13px] text-pk-tx-2">{hint}</p>}
      {action && <div className="mt-1 pl-[1.625rem]">{action}</div>}
    </div>
  )
}

/** The whole-screen loading state: the voice line, then rows in the shape of the content. */
export function ScreenLoading() {
  const t = useTranslations("pokedex")
  return (
    <div className="flex h-full min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-[24px_28px]" aria-busy="true">
      <VoiceLine role="status">{t("estado.loading")}</VoiceLine>
      <div aria-hidden="true" className="flex flex-col divide-y divide-pk-ln-1 border-y border-pk-ln-1">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 py-3.5">
            <i className="pk-sk block h-8 w-8 flex-none" />
            <i className="pk-sk block h-3.5 w-40" />
            <i className="pk-sk block h-3 flex-1" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function RetryButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button variant="neutral" onClick={onClick}>
      <RefreshCwIcon className="h-4 w-4" />
      {label}
    </Button>
  )
}
