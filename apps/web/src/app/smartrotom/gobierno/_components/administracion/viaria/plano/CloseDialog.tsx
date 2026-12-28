"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Dialog, Seg, SelectField, TextField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Direction } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { canLift } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { closureImpact } from "@/app/smartrotom/gobierno/_utils/viaria/impact"
import { REASON_MAX } from "@/app/smartrotom/gobierno/_utils/viaria/restrictions"
import { useOrder, type Names } from "../ui"
import { useImpactText } from "./useImpactText"

/** Asks before a road is shut or opened, saying who pays for it. Nothing is sent while it is open. */
export function CloseDialog({ desk, names, segmentId, mode, onClose, onDone }: { desk: ViariaDesk; names: Names; segmentId: string; mode: "close" | "open"; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("boletin.viaria.plano.dialog")
  const tc = useTranslations("boletin.viaria.cause")
  const { net } = desk
  const [direction, setDirection] = React.useState<Direction>("both")
  const [reason, setReason] = React.useState("")
  const [tried, setTried] = React.useState(false)
  const { problem, give } = useOrder()
  const segment = net.segments.find((s) => s.id === segmentId)
  const own = net.causes.filter((c) => c.segmentId === segmentId && canLift(net, c))
  const rest = net.causes.filter((c) => c.segmentId === segmentId && !canLift(net, c))
  const [causeId, setCauseId] = React.useState(own[0]?.id ?? "")
  const impact = React.useMemo(() => closureImpact(net, segmentId), [net, segmentId])
  const impactText = useImpactText(names)
  if (!segment) return null

  const code = names.code(segment)
  const kicker = code ? `${code} · ${names.metres(segment.length)}` : names.metres(segment.length)
  const title = names.segment(segmentId)
  if (mode === "open") {
    const left = own.length - 1 + rest.length
    return (
      <Dialog kicker={kicker} title={t("openTitle", { segment: title })} okLabel={t("openOk")} busy={desk.busy} okDisabled={!causeId} blockError={problem} onOk={() => void give(desk.reopenSegment(segmentId, causeId), onDone)} onClose={onClose}>
        {own.length > 1 ? (
          <SelectField label={t("which")} value={causeId} onChange={setCauseId} options={own.map((c) => ({ value: c.id, label: c.reason || tc(c.kind) }))} />
        ) : (
          <p>{own[0]?.reason ? t("openReason", { reason: own[0].reason }) : t("openPlain")}</p>
        )}
        {left > 0 ? (
          <div className="vi-warn" data-tone="bad">
            <b>{t("stillTitle")}</b>
            <p>{t("still", { count: left })}</p>
          </div>
        ) : null}
      </Dialog>
    )
  }
  const missing = reason.trim() === ""
  const bad = impact.isolated.length > 0 || impact.shut === null
  return (
    <Dialog
      kicker={kicker}
      title={t("closeTitle", { segment: title })}
      okLabel={t("closeOk")}
      okTone="dan"
      busy={desk.busy}
      blockError={problem}
      onOk={() => {
        setTried(true)
        if (!missing) void give(desk.closeSegment(segmentId, direction, reason.trim()), onDone)
      }}
      onClose={onClose}
    >
      <div className="fld">
        <span className="lbl">{t("way")}</span>
        <Seg
          label={t("way")}
          value={direction}
          onChange={(v) => setDirection(v as Direction)}
          options={[
            { id: "both", label: t("both") },
            { id: "ab", label: t("towards", { place: names.node(segment.to) }) },
            { id: "ba", label: t("towards", { place: names.node(segment.from) }) },
          ]}
        />
      </div>
      <TextField label={t("reason")} value={reason} onChange={setReason} maxLength={REASON_MAX} hint={t("reasonHint", { max: REASON_MAX })} error={tried && missing ? t("reasonMissing") : undefined} />
      <div className="vi-warn" data-tone={bad ? "bad" : undefined}>
        <b>{impact.isolated.length > 0 ? t("isolates", { count: impact.isolated.length }) : impact.shut === null ? t("splits") : t("hasDetour")}</b>
        <p>{impactText(impact, segment.length)}</p>
      </div>
    </Dialog>
  )
}
