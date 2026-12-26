"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { AreaField, Dialog, Icon, Seg, TextField } from "@/app/smartrotom/gobierno/_components/boletin"
import { ISSUE_PRIORITIES, type IssuePriority } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { SegmentField, useOrder, type Names } from "../ui"

export const TITLE_MAX = 80

/** Opens a report about a stretch of road. Saying that nobody can pass closes it at once. */
export function ReportDialog({ desk, names, segmentId, onClose, onDone }: { desk: ViariaDesk; names: Names; segmentId: string; onClose: () => void; onDone: (issueId: string) => void }) {
  const t = useTranslations("boletin.viaria.conservacion.reportDialog")
  const tp = useTranslations("boletin.viaria.conservacion.priority")
  const [where, setWhere] = React.useState(segmentId)
  const [title, setTitle] = React.useState("")
  const [detail, setDetail] = React.useState("")
  const [priority, setPriority] = React.useState<IssuePriority>("normal")
  const [cut, setCut] = React.useState(false)
  const [tried, setTried] = React.useState(false)
  const { problem, give } = useOrder()
  const ready = title.trim() !== "" && where !== ""
  return (
    <Dialog
      title={t("title")}
      okLabel={t("ok")}
      busy={desk.busy}
      blockError={problem}
      onOk={() => {
        setTried(true)
        if (ready) void give(desk.report({ title: title.trim(), priority, segmentId: where, assetId: null, detail: detail.trim(), cutConfirmed: cut }), onDone)
      }}
      onClose={onClose}
    >
      <TextField label={t("what")} value={title} onChange={setTitle} maxLength={TITLE_MAX} error={tried && !title.trim() ? t("whatMissing") : undefined} />
      <SegmentField net={desk.net} names={names} value={where} onChange={setWhere} error={tried && !where ? t("whereMissing") : undefined} />
      <div className="fld">
        <span className="lbl">{t("priority")}</span>
        <Seg label={t("priority")} value={priority} onChange={(v) => setPriority(v as IssuePriority)} options={[...ISSUE_PRIORITIES].reverse().map((id) => ({ id, label: tp(id) }))} />
      </div>
      <AreaField label={t("detail")} value={detail} onChange={setDetail} maxLength={500} />
      <button type="button" className="chk" aria-pressed={cut} onClick={() => setCut(!cut)}>
        <span className="bx"><Icon name="check" /></span>
        <span>
          <b>{t("cut")}</b>
          <br />
          <span className="mut">{t("cutHint")}</span>
        </span>
      </button>
    </Dialog>
  )
}
