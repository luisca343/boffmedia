"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadSign, SignArrowIcon } from "@/components/smartrotom/vial"
import { BackButton, Button, DetailPane, Dialog, IconButton, TextField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Asset, Sign } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { signShareUrl } from "@/app/smartrotom/gobierno/_utils/viaria/signLink"
import { hasSignErrors, SIGN_DIRECTION_ORDER, SIGN_NAME_MAX, SIGN_ROWS_MAX, SIGN_ROWS_MIN, signDistance, signLinks, validateSignDraft, type SignDraft, type SignRowDraft } from "@/app/smartrotom/gobierno/_utils/viaria/signs"
import type { Goto } from "../state"
import { Problem, useOrder, type Names } from "../ui"
import { Elevation } from "./Elevation"
import { GroundState } from "./GroundState"

const draftOf = (sign: Sign | null): SignDraft =>
  sign
    ? { id: sign.id, name: sign.name, roadCode: sign.roadCode, rows: sign.rows.map((r) => ({ destination: r.destination, distance: String(r.distance), direction: r.direction })) }
    : { id: null, name: "", roadCode: "", rows: [{ destination: "", distance: "", direction: "straight" }] }

/**
 * A direction sign being written, drawn above as it will hang. Once the sign has a place, the network measures how
 * far each known town is; before that, or for a name the network does not know, the metres are typed.
 */
export function SignFile({
  desk,
  names,
  sign,
  asset,
  say,
  onDirty,
  onGoto,
  onBack,
  onPlace,
  onSaved,
  onRemoved,
}: {
  desk: ViariaDesk
  names: Names
  /** Null while a new one is written. */
  sign: Sign | null
  /** What holds it by the road, once it has been placed. */
  asset: Asset | null
  say: (message: string) => void
  onDirty: (dirty: boolean) => void
  onGoto: Goto
  onBack: () => void
  onPlace: () => void
  onSaved: (id: string) => void
  onRemoved: () => void
}) {
  const t = useTranslations("boletin.viaria.senales")
  const { net } = desk
  const places = React.useId()
  const [saved, setSaved] = React.useState(() => draftOf(sign))
  const [draft, setDraft] = React.useState(saved)
  const [tried, setTried] = React.useState(false)
  const [removing, setRemoving] = React.useState(false)
  const [ground, setGround] = React.useState(asset?.state ?? "operational")
  const save = useOrder()
  const state = useOrder()
  const remove = useOrder()
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  React.useEffect(() => onDirty(dirty), [dirty, onDirty])
  React.useEffect(() => () => onDirty(false), [onDirty])

  const errors = validateSignDraft(draft)
  const locked = desk.locked !== null || desk.busy
  const measure = (destination: string) => (asset ? signDistance(net, asset, destination) : null)
  const setRow = (i: number, patch: Partial<SignRowDraft>) => setDraft({ ...draft, rows: draft.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const setDestination = (i: number, destination: string) => {
    const metres = measure(destination)
    setRow(i, metres === null ? { destination } : { destination, distance: String(metres) })
  }
  const measured = draft.rows.map((r) => measure(r.destination))
  const off = measured.some((m, i) => m !== null && String(m) !== draft.rows[i].distance)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(signShareUrl(draft))
      say(t("linkCopied"))
    } catch {
      say(t("linkFailed"))
    }
  }
  const submit = () => {
    setTried(true)
    if (hasSignErrors(errors)) return
    void save.give(desk.saveSign(draft), (id) => {
      setSaved(draft)
      setTried(false)
      onDirty(false)
      say(t("saved"))
      if (!sign) onSaved(id)
    })
  }

  return (
    <>
      <DetailPane
        bar={
          <>
            <Button tone="pri" disabled={locked || (sign !== null && !dirty)} loading={desk.busy} onClick={submit}>{t("save")}</Button>
            {sign ? <Button onClick={() => void copy()}>{t("copyLink")}</Button> : null}
            {sign ? <Button tone="qui" disabled={locked} onClick={() => setRemoving(true)}>{t("withdraw")}</Button> : null}
            {desk.locked ? <Why>{desk.locked}</Why> : null}
          </>
        }
      >
        <BackButton onClick={onBack} label={t("back")} />
        <p className="kick">{sign ? t("kicker", { id: sign.id, state: asset ? t(`state.${asset.state}`) : t("notPlaced") }) : t("newKicker")}</p>
        <h2 className="h2 vi-title">{draft.name.trim() || t("newTitle")}</h2>
        {asset ? <p className="mut">{names.segment(asset.segmentId)}</p> : null}
        <Elevation
          desk={desk}
          asset={asset}
          stand="gantry"
          unplaced={
            <>
              <p>{sign ? t("unplaced") : t("unplacedNew")}</p>
              {sign && desk.live ? <Button size="sm" icon="pin" disabled={locked} onClick={onPlace}>{t("place")}</Button> : null}
            </>
          }
        >
          <RoadSign
            road={draft.roadCode.trim().toUpperCase()}
            lines={draft.rows.map((r) => ({ arrow: r.direction, place: r.destination, far: Number(r.distance) > 0 ? names.metres(Number(r.distance)) : undefined }))}
            label={t("drawing", { places: draft.rows.map((r) => r.destination).filter(Boolean).join(", ") || "—" })}
          />
        </Elevation>

        <div className="cols c2">
          <TextField label={t("name")} value={draft.name} maxLength={SIGN_NAME_MAX} onChange={(name) => setDraft({ ...draft, name })} error={tried && errors.name ? t("nameMissing") : undefined} />
          <TextField label={t("road")} value={draft.roadCode} maxLength={10} onChange={(roadCode) => setDraft({ ...draft, roadCode })} error={tried && errors.roadCode ? t("roadMissing") : undefined} />
        </div>
        <section className="vi-lines" aria-label={t("lines")}>
          <div className="thead" aria-hidden>
            <span>{t("direction")}</span>
            <span>{t("destination")}</span>
            <span>{t("metres")}</span>
            <span />
          </div>
          <datalist id={places}>
            {[...new Set(net.nodes.filter((n) => n.advertised && n.name).map((n) => n.name))].sort().map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {draft.rows.map((row, i) => {
            const wrong = tried ? errors.rows?.[i] : undefined
            return (
              <div key={i} className="vi-line" role="group" aria-label={t("line", { n: i + 1 })}>
                <div className="vi-arrows" role="group" aria-label={t("direction")}>
                  {SIGN_DIRECTION_ORDER.map((d) => (
                    <button key={d} type="button" aria-pressed={row.direction === d} aria-label={t(`arrow.${d}`)} onClick={() => setRow(i, { direction: d })}>
                      <SignArrowIcon arrow={d} />
                    </button>
                  ))}
                </div>
                <input className="inp" list={places} aria-label={t("destination")} aria-invalid={wrong?.destination ? true : undefined} value={row.destination} maxLength={32} onChange={(e) => setDestination(i, e.target.value)} />
                <input className="inp mono" inputMode="numeric" aria-label={t("metres")} aria-invalid={wrong?.distance ? true : undefined} value={row.distance} maxLength={6} onChange={(e) => setRow(i, { distance: e.target.value.replace(/\D/g, "") })} />
                <IconButton icon="close" label={t("removeLine", { n: i + 1 })} disabled={draft.rows.length <= SIGN_ROWS_MIN} onClick={() => setDraft({ ...draft, rows: draft.rows.filter((_, j) => j !== i) })} />
              </div>
            )
          })}
          {tried && errors.rows ? <p className="err" role="alert">{t("linesWrong")}</p> : null}
          <div className="hstack vi-lines-foot">
            <Button size="sm" icon="plus" disabled={draft.rows.length >= SIGN_ROWS_MAX} onClick={() => setDraft({ ...draft, rows: [...draft.rows, { destination: "", distance: "", direction: "straight" }] })}>
              {t("addLine")}
            </Button>
            {off ? (
              <Button size="sm" onClick={() => setDraft({ ...draft, rows: draft.rows.map((r, i) => (measured[i] === null ? r : { ...r, distance: String(measured[i]) })) })}>
                {t("measure")}
              </Button>
            ) : null}
            <span className="hint">{asset ? t("linesHintPlaced", { max: SIGN_ROWS_MAX }) : t("linesHint", { max: SIGN_ROWS_MAX })}</span>
          </div>
        </section>
        <Problem>{save.problem}</Problem>
        {asset ? (
          <>
            <GroundState desk={desk} asset={asset} value={ground} onChange={setGround} onGoto={onGoto} />
            {ground !== asset.state ? (
              <Button disabled={locked} onClick={() => void state.give(desk.setAssetState(asset.id, ground), (issueId) => say(issueId ? t("stateReported") : t("stateSaved")))}>
                {t("saveState")}
              </Button>
            ) : null}
            <Problem>{state.problem}</Problem>
          </>
        ) : null}
      </DetailPane>
      {removing && sign ? (
        <Dialog
          title={t("withdrawTitle", { name: sign.name })}
          okLabel={t("withdraw")}
          okTone="dan"
          busy={desk.busy}
          blockError={remove.problem}
          onOk={() =>
            void remove.give(desk.removeSign(sign.id), () => {
              onDirty(false)
              say(t("withdrawn"))
              onRemoved()
            })
          }
          onClose={() => setRemoving(false)}
        >
          <p>{t("withdrawSign", { count: signLinks(net, sign.id).length })}</p>
        </Dialog>
      ) : null}
    </>
  )
}
