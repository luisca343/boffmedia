"use client"

import { useTranslations } from "next-intl"
import { Tag, type Tone } from "@/app/smartrotom/gobierno/_components/boletin"
import type { SegmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"

const TONE: Record<SegmentStatus, Tone> = { open: "ok", closed: "bad", cut: "bad", paused: "pend", pending: "live" }

/** The state of a segment for a driver, always in words. */
export function StatusTag({ status }: { status: SegmentStatus }) {
  return <Tag tone={TONE[status]}>{useTranslations("boletin.viaria.status")(status)}</Tag>
}
