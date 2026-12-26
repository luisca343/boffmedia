"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Dialog, Seg, SelectField, TextField } from "@/app/smartrotom/gobierno/_components/boletin"
import { ASSET_KINDS, type AssetKind } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { HOLDS_SIGN } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { SegmentField, useOrder, type Names } from "../ui"

/**
 * Adds to the inventory something that already stands by a road, or gives a written sign its place. A sign that does
 * not exist yet is written first. It records: nothing is built in the world.
 */
export function AddDialog({ desk, names, signId, onClose, onNewSign, onDone }: { desk: ViariaDesk; names: Names; /** The sign to place, or null to choose what to add. */ signId: string | null; onClose: () => void; onNewSign: () => void; onDone: (assetId: string, signId: string | null) => void }) {
  const t = useTranslations("boletin.viaria.senales.addDialog")
  const tk = useTranslations("boletin.viaria.inventario.kind")
  const { net } = desk
  const sign = net.signs.find((s) => s.id === signId)
  const [what, setWhat] = React.useState<"sign" | "asset">(sign ? "asset" : "sign")
  const [kind, setKind] = React.useState<AssetKind>("gantry")
  const [held, setHeld] = React.useState(signId ?? "")
  const [segmentId, setSegmentId] = React.useState("")
  const [at, setAt] = React.useState("50")
  const [facing, setFacing] = React.useState<"ab" | "ba">("ab")
  const [tried, setTried] = React.useState(false)
  const { problem, give } = useOrder()
  const segment = net.segments.find((s) => s.id === segmentId)
  const percent = Number(at)
  const wrongAt = at === "" || percent > 100
  const holds = HOLDS_SIGN.includes(kind)
  const free = net.signs.filter((s) => s.id === signId || !net.assets.some((a) => a.signId === s.id && a.state !== "removed"))

  return (
    <Dialog
      title={sign ? t("place", { name: sign.name }) : t("title")}
      okLabel={what === "sign" ? t("write") : t("ok")}
      busy={desk.busy}
      blockError={problem}
      onOk={() => {
        if (what === "sign") return onNewSign()
        setTried(true)
        const with_ = holds && held ? held : null
        if (segment && !wrongAt) void give(desk.addAsset({ kind, segmentId, at: percent, facing, signId: with_ }), (id) => onDone(id, with_))
      }}
      onClose={onClose}
    >
      {sign ? null : (
        <div className="fld">
          <span className="lbl">{t("what")}</span>
          <Seg label={t("what")} value={what} onChange={(v) => setWhat(v as "sign" | "asset")} options={[{ id: "sign", label: t("newSign") }, { id: "asset", label: t("standing") }]} />
        </div>
      )}
      {what === "sign" ? (
        <p className="vi-note">{t("signFirst")}</p>
      ) : (
        <>
          <SelectField label={t("kind")} value={kind} onChange={(v) => setKind(v as AssetKind)} options={(sign ? HOLDS_SIGN : ASSET_KINDS).map((k) => ({ value: k, label: tk(k) }))} />
          {holds && !sign && free.length > 0 ? <SelectField label={t("holds")} value={held} onChange={setHeld} options={[{ value: "", label: t("holdsNone") }, ...free.map((s) => ({ value: s.id, label: s.name }))]} /> : null}
          <SegmentField net={net} names={names} value={segmentId} onChange={setSegmentId} error={tried && !segment ? t("segmentMissing") : undefined} />
          {segment ? (
            <>
              <TextField
                label={t("at", { place: names.node(segment.from) })}
                value={at}
                onChange={(v) => setAt(v.replace(/\D/g, "").slice(0, 3))}
                hint={wrongAt ? undefined : t("atHint", { distance: names.metres((segment.length * percent) / 100) })}
                error={wrongAt ? t("atWrong") : undefined}
              />
              <div className="fld">
                <span className="lbl">{t("facing")}</span>
                <Seg label={t("facing")} value={facing} onChange={(v) => setFacing(v as "ab" | "ba")} options={[{ id: "ab", label: names.node(segment.to) }, { id: "ba", label: names.node(segment.from) }]} />
              </div>
            </>
          ) : null}
          <p className="vi-note">{t("note")}</p>
        </>
      )}
    </Dialog>
  )
}
