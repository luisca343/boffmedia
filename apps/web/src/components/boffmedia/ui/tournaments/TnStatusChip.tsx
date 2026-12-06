"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@boffmedia/ui"
import { statusBadge } from "@/components/boffmedia/ui/events/status-map"
import { TN_STATUS_TONE, tnPhaseOfLife } from "./tn-status"

/** A tournament's status as text, in the same badge the events use. */
export function TnStatusChip({
  status,
  registrationOpen,
  size,
  className,
}: {
  status: string
  registrationOpen?: boolean | null
  size?: "sm" | "md" | "lg"
  className?: string
}) {
  const t = useTranslations("torneos.status")
  const phase = tnPhaseOfLife(status, registrationOpen)
  return (
    <Badge {...statusBadge(TN_STATUS_TONE[phase])} size={size === "lg" ? "lg" : "md"} className={className}>
      {t(phase)}
    </Badge>
  )
}
