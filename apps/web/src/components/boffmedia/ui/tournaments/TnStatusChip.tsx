"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { StatusChip } from "@/components/boffmedia/ui/events/EventStatusChip"
import { TN_STATUS_TONE, tnPhaseOfLife } from "./tn-status"

/** A tournament's status as text, in the same badge the events use. */
export function TnStatusChip({
  status,
  registrationOpen,
  lg,
  sm,
  className,
}: {
  status: string
  registrationOpen?: boolean | null
  lg?: boolean
  sm?: boolean
  className?: string
}) {
  const t = useTranslations("torneos.status")
  const phase = tnPhaseOfLife(status, registrationOpen)
  return <StatusChip tone={TN_STATUS_TONE[phase]} label={t(phase)} lg={lg} sm={sm} className={className} />
}
