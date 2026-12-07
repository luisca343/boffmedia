"use client"

import { useTranslations } from "next-intl"
import { formatClock } from "../../_utils/progress"
import { TextButton } from "./TextLink"
import { cx } from "./cx"

/**
 * One line under the player when it started past 0:00 (D-49): where it picked
 * up, and "Empezar de cero" to go back. Not a toast: it stays until the viewer
 * decides or the video changes.
 */
export function ResumeNotice({
  seconds,
  onStartOver,
  className,
}: {
  seconds: number
  onStartOver: () => void
  className?: string
}) {
  const t = useTranslations("mewtube.library")
  return (
    <p className={cx("m-0 flex flex-wrap items-center gap-x-4 font-mtb text-mtb-meta text-mtb-ink-2", className)}>
      <span>{t("resumeNotice", { time: formatClock(seconds) })}</span>
      <TextButton onClick={onStartOver} className="font-semibold text-mtb-accent-text">
        {t("startOver")}
      </TextButton>
    </p>
  )
}
