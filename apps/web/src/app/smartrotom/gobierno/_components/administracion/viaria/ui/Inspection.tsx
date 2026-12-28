"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, Tag } from "@/app/smartrotom/gobierno/_components/boletin"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { issueKey, signItems } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { inspectScope, type InspectionScope } from "@/app/smartrotom/gobierno/_utils/viaria/inspection"
import type { Goto } from "../state"
import type { Names } from "./names"
import { useAssetText } from "./useAssetText"

/** What is registered along a road or a segment, and what of it is damaged or missing, each with its report. */
export function Inspection({ desk, names, scope, onGoto }: { desk: ViariaDesk; names: Names; scope: InspectionScope; onGoto: Goto }) {
  const t = useTranslations("boletin.viaria.inspection")
  const ts = useTranslations("boletin.viaria.senales.state")
  const { net } = desk
  const textOf = useAssetText(net, names)
  const { reviewed, anomalies } = inspectScope(net, scope)
  const open = (assetId: string) => {
    const item = signItems(net).find((i) => i.asset?.id === assetId)
    if (item) onGoto({ tab: "senales", key: item.key })
  }
  return (
    <section className="sec">
      <h3 className="kick">{t("title")}</h3>
      <p className="vi-note">{reviewed.length === 0 ? t("none") : anomalies.length === 0 ? t("clear", { count: reviewed.length }) : t("found", { count: anomalies.length, total: reviewed.length })}</p>
      {anomalies.map(({ asset, issueId }) => {
        const { name, where } = textOf(asset)
        return (
          <div key={asset.id} className="vi-cause">
            <div className="gb-grow">
              <button type="button" className="vi-link gb-b" onClick={() => open(asset.id)}>{name}</button>
              <div className="mut">{scope.kind === "road" ? `${names.segment(asset.segmentId)} · ${where}` : where}</div>
            </div>
            <Tag tone="bad">{ts(asset.state)}</Tag>
            {issueId ? (
              <Button size="sm" onClick={() => onGoto({ tab: "conservacion", key: issueKey(issueId) })}>{t("seeReport")}</Button>
            ) : (
              <Button size="sm" disabled={desk.locked !== null || desk.busy} onClick={() => onGoto({ tab: "new-report", segmentId: asset.segmentId, assetId: asset.id })}>{t("openReport")}</Button>
            )}
          </div>
        )
      })}
    </section>
  )
}
