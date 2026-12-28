"use client"

import { useTranslations } from "next-intl"
import { Button, Seg } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Asset, AssetState } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { issueKey } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { openIssueForAsset } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import type { Goto } from "../state"

const STATES = ["operational", "damaged", "missing"] as const

/** What somebody found on the ground. Saving it is up to whoever holds the file. */
export function GroundState({ desk, asset, value, onChange, onGoto }: { desk: ViariaDesk; asset: Asset; value: AssetState; onChange: (next: AssetState) => void; onGoto: Goto }) {
  const t = useTranslations("boletin.viaria.senales")
  const issue = openIssueForAsset(desk.net, asset.id)
  return (
    <section className="sec">
      <h3 className="kick">{t("ground")}</h3>
      <Seg label={t("ground")} value={value} onChange={(v) => onChange(v as AssetState)} options={STATES.map((id) => ({ id, label: t(`state.${id}`), disabled: desk.locked !== null || desk.busy }))} />
      {issue ? (
        <div className="vi-cause">
          <span className="gb-grow gb-b">{issue.title}</span>
          <Button size="sm" onClick={() => onGoto({ tab: "conservacion", key: issueKey(issue.id) })}>{t("seeReport")}</Button>
        </div>
      ) : (
        <p className="vi-note">{t("groundNote")}</p>
      )}
    </section>
  )
}
