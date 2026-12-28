"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Dialog, Icon, Seg, TextField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Direction, Issue } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { validateWindow } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import { useOrder, type Names } from "../ui"
import { TITLE_MAX } from "./ReportDialog"

const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

/** Plans the work that repairs a report. Its days are a plan: the road closes when somebody starts it, not by date. */
export function WorkDialog({ desk, names, issue, onClose, onDone }: { desk: ViariaDesk; names: Names; issue: Issue; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("boletin.viaria.conservacion.workDialog")
  const segment = desk.net.segments.find((s) => s.id === issue.segmentId)
  const [title, setTitle] = React.useState(issue.title)
  const [reason, setReason] = React.useState("")
  const [start, setStart] = React.useState(today)
  const [end, setEnd] = React.useState(today)
  const [closes, setCloses] = React.useState(false)
  const [direction, setDirection] = React.useState<Direction>("both")
  const [tried, setTried] = React.useState(false)
  const { problem, give } = useOrder()
  const wrong = validateWindow(start, end)
  const ready = title.trim() !== "" && reason.trim() !== "" && wrong === null
  return (
    <Dialog
      kicker={t("from", { id: issue.id })}
      title={t("title")}
      okLabel={t("ok")}
      busy={desk.busy}
      blockError={problem}
      onOk={() => {
        setTried(true)
        if (ready) void give(desk.scheduleWork({ title: title.trim(), segmentId: issue.segmentId, issueId: issue.id, closes, closureDirection: direction, startDate: start, endDate: end, reason: reason.trim() }), onDone)
      }}
      onClose={onClose}
    >
      <TextField label={t("name")} value={title} onChange={setTitle} maxLength={TITLE_MAX} error={tried && !title.trim() ? t("nameMissing") : undefined} />
      <TextField label={t("reason")} value={reason} onChange={setReason} maxLength={200} error={tried && !reason.trim() ? t("reasonMissing") : undefined} />
      <div className="cols c2">
        <DayField label={t("start")} value={start} onChange={setStart} error={tried && wrong === "startInvalid" ? t("dayWrong") : undefined} />
        <DayField label={t("end")} value={end} onChange={setEnd} error={tried && wrong === "endInvalid" ? t("dayWrong") : wrong === "endBeforeStart" ? t("endBefore") : undefined} />
      </div>
      <button type="button" className="chk" aria-pressed={closes} onClick={() => setCloses(!closes)}>
        <span className="bx"><Icon name="check" /></span>
        <span>
          <b>{t("closes")}</b>
          <br />
          <span className="mut">{t("closesHint")}</span>
        </span>
      </button>
      {closes && segment ? (
        <Seg
          label={t("way")}
          value={direction}
          onChange={(v) => setDirection(v as Direction)}
          options={[{ id: "both", label: t("both") }, { id: "ab", label: t("towards", { place: names.node(segment.to) }) }, { id: "ba", label: t("towards", { place: names.node(segment.from) }) }]}
        />
      ) : null}
    </Dialog>
  )
}

function DayField({ label, value, onChange, error }: { label: string; value: string; onChange: (value: string) => void; error?: string }) {
  const id = React.useId()
  return (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="date" className="inp" value={value} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} onChange={(e) => onChange(e.target.value)} />
      {error ? <span id={`${id}-e`} className="err" role="alert">{error}</span> : null}
    </div>
  )
}
