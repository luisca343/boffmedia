"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { AreaField, Dialog, Icon, Seg, SelectField, TextField } from "@/app/smartrotom/gobierno/_components/boletin"
import { ISSUE_PRIORITIES, type IssuePriority } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { openIssueForAsset } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import type { ReportSeed } from "../state"
import { SegmentField, useAssetText, useOrder, type Names } from "../ui"

export const TITLE_MAX = 80
/** What the register keeps of the evidence. */
const EVIDENCE_MAX = 500

/** Opens a report about a stretch of road or something that stands by it. Saying that nobody can pass closes it at once. */
export function ReportDialog({ desk, names, seed, onClose, onDone }: { desk: ViariaDesk; names: Names; seed: ReportSeed; onClose: () => void; onDone: (issueId: string) => void }) {
  const t = useTranslations("boletin.viaria.conservacion.reportDialog")
  const tp = useTranslations("boletin.viaria.conservacion.priority")
  const ts = useTranslations("boletin.viaria.senales")
  const { net } = desk
  const textOf = useAssetText(net, names)
  const [where, setWhere] = React.useState(seed.segmentId)
  const [assetId, setAssetId] = React.useState(seed.assetId ?? "")
  const [title, setTitle] = React.useState(() => {
    const asset = net.assets.find((a) => a.id === seed.assetId)
    return asset ? ts("reportTitle", { thing: textOf(asset).name }).slice(0, TITLE_MAX) : ""
  })
  const [detail, setDetail] = React.useState("")
  const [evidence, setEvidence] = React.useState("")
  const [priority, setPriority] = React.useState<IssuePriority>("normal")
  const [cut, setCut] = React.useState(false)
  const [tried, setTried] = React.useState(false)
  const { problem, give } = useOrder()
  const assets = net.assets.filter((a) => a.segmentId === where && a.state !== "removed")
  const ready = title.trim() !== "" && where !== ""
  return (
    <Dialog
      title={t("title")}
      okLabel={t("ok")}
      busy={desk.busy}
      blockError={problem}
      onOk={() => {
        setTried(true)
        if (ready) void give(desk.report({ title: title.trim(), priority, segmentId: where, assetId: assetId || null, detail: detail.trim(), evidence: evidence.trim(), cutConfirmed: cut }), onDone)
      }}
      onClose={onClose}
    >
      <TextField label={t("what")} value={title} onChange={setTitle} maxLength={TITLE_MAX} error={tried && !title.trim() ? t("whatMissing") : undefined} />
      <SegmentField
        net={net}
        names={names}
        value={where}
        onChange={(id) => {
          setWhere(id)
          setAssetId("")
        }}
        error={tried && !where ? t("whereMissing") : undefined}
      />
      {assets.length > 0 ? (
        <SelectField
          label={t("asset")}
          value={assetId}
          onChange={setAssetId}
          hint={assetId && openIssueForAsset(net, assetId) ? t("assetReported") : undefined}
          options={[
            { value: "", label: t("assetNone") },
            ...assets.map((a) => {
              const { name, where } = textOf(a)
              return { value: a.id, label: `${name} · ${where}` }
            }),
          ]}
        />
      ) : null}
      <div className="fld">
        <span className="lbl">{t("priority")}</span>
        <Seg label={t("priority")} value={priority} onChange={(v) => setPriority(v as IssuePriority)} options={[...ISSUE_PRIORITIES].reverse().map((id) => ({ id, label: tp(id) }))} />
      </div>
      <AreaField label={t("detail")} value={detail} onChange={setDetail} maxLength={500} />
      <TextField label={t("evidence")} value={evidence} onChange={setEvidence} hint={t("evidenceHint")} maxLength={EVIDENCE_MAX} />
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
