"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadShield, RoadsidePicture } from "@/components/smartrotom/vial"
import { Button, ChipGroup, Empty, Rows, Split, Tag } from "@/app/smartrotom/gobierno/_components/boletin"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { assetKey, needsCare, signItems, signKey, type SignItem } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { NEW_SIGN, type Goto, type ViariaState } from "../state"
import { useNames } from "../ui"
import { AddDialog } from "./AddDialog"
import { AssetFile } from "./AssetFile"
import { SignFile } from "./SignFile"

type SignsState = ViariaState["senales"]
const FILTERS: Record<SignsState["filter"], (item: SignItem) => boolean> = { all: () => true, signs: (i) => i.sign !== null, care: (i) => needsCare(i.asset) }

/**
 * Signs and road equipment in one list. A direction sign is written here and drawn as it will hang; anything else is
 * told whether it stands, is damaged or is missing. `guard` asks before a half-written sign is left behind.
 */
export function SenalesView({
  desk,
  state,
  onChange,
  onGoto,
  say,
  guard,
  onDirty,
}: {
  desk: ViariaDesk
  state: SignsState
  onChange: (next: SignsState) => void
  onGoto: Goto
  say: (message: string) => void
  guard: (proceed: () => void) => void
  onDirty: (dirty: boolean) => void
}) {
  const t = useTranslations("boletin.viaria.senales")
  const tk = useTranslations("boletin.viaria.inventario.kind")
  const { net } = desk
  const names = useNames(net)
  const [adding, setAdding] = React.useState<{ signId: string | null } | null>(null)

  const items = React.useMemo(() => signItems(net), [net])
  const shown = items.filter(FILTERS[state.filter])
  const isNew = state.key === NEW_SIGN
  const chosen = isNew ? null : (items.find((i) => i.key === state.key) ?? shown[0] ?? null)
  const open = (key: string) => guard(() => onChange({ ...state, key, open: true }))
  const title = (i: SignItem) => i.sign?.name ?? (i.asset ? tk(i.asset.kind) : "")
  const under = (i: SignItem) => (i.asset ? names.segment(i.asset.segmentId) : (i.sign?.rows.map((r) => r.destination).join(", ") ?? ""))
  const code = (i: SignItem) => i.sign?.roadCode ?? (i.asset ? names.codeOf(i.asset.segmentId) : "")
  const add = () => (desk.live ? setAdding({ signId: null }) : open(NEW_SIGN))
  const back = () => guard(() => onChange({ ...state, key: isNew ? null : state.key, open: false }))
  const count = (filter: SignsState["filter"]) => items.filter(FILTERS[filter]).length

  return (
    <>
      <Split
        open={state.open}
        listLabel={t("list")}
        header={
          <>
            <div className="hstack">
              <div className="gb-grow">
                <ChipGroup
                  label={t("filter.label")}
                  value={state.filter}
                  onChange={(filter) => onChange({ ...state, filter: filter as SignsState["filter"] })}
                  options={[
                    { id: "all", label: t("filter.all"), count: count("all") },
                    { id: "signs", label: t("filter.signs"), count: count("signs") },
                    { id: "care", label: t("filter.care"), count: count("care") },
                  ]}
                />
              </div>
              <Button size="sm" icon="plus" disabled={desk.locked !== null || desk.busy} onClick={add}>
                {t("add")}
              </Button>
            </div>
            {desk.live ? null : <p className="hint">{t("offline")}</p>}
          </>
        }
        list={
          shown.length === 0 ? (
            <Empty title={t("noneTitle")} body={state.filter === "care" ? t("noneCare") : t("noneBody")} />
          ) : (
            <Rows label={t("list")}>
              {shown.map((i) => (
                <button key={i.key} type="button" className="row vi-row vi-row-sign" aria-current={i.key === chosen?.key || undefined} onClick={() => open(i.key)}>
                  <span className="vi-pic">
                    <RoadsidePicture kind={i.asset?.kind ?? "gantry"} limit={net.roads.find((r) => r.code === code(i))?.requestedSpeed} />
                  </span>
                  <span>
                    <span className="t">{title(i)}</span>
                    <span className="s">{under(i)}</span>
                  </span>
                  <span className="r">
                    {code(i) ? <RoadShield code={code(i)} /> : null}
                    {i.asset && needsCare(i.asset) ? <Tag tone="bad">{t(`state.${i.asset.state}`)}</Tag> : null}
                  </span>
                </button>
              ))}
            </Rows>
          )
        }
        detail={
          isNew || chosen?.sign ? (
            <SignFile
              key={isNew ? NEW_SIGN : chosen?.key}
              desk={desk}
              names={names}
              sign={chosen?.sign ?? null}
              asset={chosen?.asset ?? null}
              say={say}
              onDirty={onDirty}
              onGoto={onGoto}
              onBack={back}
              onPlace={() => setAdding({ signId: chosen?.sign?.id ?? null })}
              onSaved={(id) => onChange({ ...state, key: signKey(id), open: true })}
              onRemoved={() => onChange({ ...state, key: null, open: false })}
            />
          ) : chosen?.asset ? (
            <AssetFile key={chosen.key} desk={desk} names={names} asset={chosen.asset} say={say} onGoto={onGoto} onBack={back} onRemoved={() => onChange({ ...state, key: null, open: false })} />
          ) : (
            <main className="det">
              <Empty title={t("noneTitle")} body={t("noneBody")} />
            </main>
          )
        }
      />
      {adding ? (
        <AddDialog
          desk={desk}
          names={names}
          signId={adding.signId}
          onClose={() => setAdding(null)}
          onNewSign={() => {
            setAdding(null)
            open(NEW_SIGN)
          }}
          onDone={(assetId, signId) => {
            setAdding(null)
            say(t("added"))
            onChange({ ...state, filter: "all", key: signId ? signKey(signId) : assetKey(assetId), open: true })
          }}
        />
      ) : null}
    </>
  )
}
