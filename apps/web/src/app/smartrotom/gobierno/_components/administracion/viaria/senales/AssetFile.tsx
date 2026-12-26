"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadsidePicture } from "@/components/smartrotom/vial"
import { BackButton, Button, DetailPane, Dialog, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Asset } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import type { Goto } from "../state"
import { Problem, useOrder, type Names } from "../ui"
import { Elevation } from "./Elevation"
import { GroundState } from "./GroundState"

/** One thing that stands by the road and holds no sign of ours: what it is, where, and how it was last found. */
export function AssetFile({ desk, names, asset, say, onGoto, onBack, onRemoved }: { desk: ViariaDesk; names: Names; asset: Asset; say: (message: string) => void; onGoto: Goto; onBack: () => void; onRemoved: () => void }) {
  const t = useTranslations("boletin.viaria.senales")
  const tk = useTranslations("boletin.viaria.inventario.kind")
  const { net } = desk
  const [value, setValue] = React.useState(asset.state)
  const [removing, setRemoving] = React.useState(false)
  const save = useOrder()
  const remove = useOrder()
  const segment = net.segments.find((s) => s.id === asset.segmentId)
  const locked = desk.locked !== null || desk.busy
  return (
    <>
      <DetailPane
        bar={
          <>
            <Button tone="pri" disabled={locked || value === asset.state} onClick={() => void save.give(desk.setAssetState(asset.id, value), (issueId) => say(issueId ? t("stateReported") : t("stateSaved")))}>
              {t("saveState")}
            </Button>
            <Button onClick={() => onGoto({ tab: "plano", pick: { kind: "segment", id: asset.segmentId } })}>{t("onPlan")}</Button>
            <Button tone="qui" disabled={locked} onClick={() => setRemoving(true)}>{t("withdraw")}</Button>
            {desk.locked ? <Why>{desk.locked}</Why> : null}
          </>
        }
      >
        <BackButton onClick={onBack} label={t("back")} />
        <p className="kick">{t("kicker", { id: asset.id, state: t(`state.${asset.state}`) })}</p>
        <h2 className="h2 vi-title">{tk(asset.kind)}</h2>
        <p className="mut">
          {segment ? t("at", { distance: names.metres((segment.length * asset.at) / 100), from: names.node(segment.from), towards: names.node(asset.facing === "ab" ? segment.to : segment.from) }) : null}
        </p>
        <Elevation desk={desk} asset={asset} stand="post">
          <span className="vi-alone">
            <RoadsidePicture kind={asset.kind} limit={net.roads.find((r) => r.id === segment?.roadId)?.requestedSpeed} />
          </span>
        </Elevation>
        <GroundState desk={desk} asset={asset} value={value} onChange={setValue} onGoto={onGoto} />
        <Problem>{save.problem}</Problem>
      </DetailPane>
      {removing ? (
        <Dialog
          title={t("withdrawTitle", { name: tk(asset.kind) })}
          okLabel={t("withdraw")}
          okTone="dan"
          busy={desk.busy}
          blockError={remove.problem}
          onOk={() =>
            void remove.give(desk.withdrawAsset(asset.id), () => {
              say(t("withdrawn"))
              onRemoved()
            })
          }
          onClose={() => setRemoving(false)}
        >
          <p>{t("withdrawBody")}</p>
        </Dialog>
      ) : null}
    </>
  )
}
