"use client"

import { useTranslations } from "next-intl"
import { Button, Tag, type Tone } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Cause, CauseKind } from "@/app/smartrotom/gobierno/_types/viaria"

const TONE: Record<CauseKind, Tone> = { manual: "bad", work: "pend", issue: "live", cut: "bad", legacy: "neu" }

/**
 * Every cause that applies to one segment, side by side. Each one keeps its own reason and author, and
 * the segment stays closed while any of them remains: lifting one never lifts the others.
 */
export function RestrictionList({
  causes,
  onOpenSource,
  className,
}: {
  causes: readonly Cause[]
  /** Opens the file (work or issue) that produced a cause. Omitted = no link. */
  onOpenSource?: (sourceId: string) => void
  className?: string
}) {
  const t = useTranslations("boletin.viaria.restrictions")
  const tk = useTranslations("boletin.viaria.cause")
  const td = useTranslations("boletin.viaria.direction")

  if (causes.length === 0) return <p className={className}>{t("none")}</p>

  return (
    <div className={className}>
      <p className="mut" style={{ margin: "0 0 8px" }}>
        {t("count", { count: causes.length })}
      </p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }} aria-label={t("label")}>
        {causes.map((cause) => (
          <li key={cause.id} className="flex flex-wrap items-center gap-2" style={{ borderTop: "1px solid var(--h2)", paddingTop: 8 }}>
            <Tag tone={TONE[cause.kind]}>{tk(cause.kind)}</Tag>
            <span className="gb-grow">
              <span className="block">{cause.reason}</span>
              <span className="mut block" style={{ fontSize: 12 }}>
                {td(cause.direction)} · {t("by", { by: cause.by })}
              </span>
            </span>
            {cause.sourceId && onOpenSource && (
              <Button tone="qui" size="sm" onClick={() => onOpenSource(cause.sourceId as string)}>
                {t("source")}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
