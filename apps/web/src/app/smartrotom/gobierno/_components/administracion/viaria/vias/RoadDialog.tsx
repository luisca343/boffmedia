"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Dialog, SelectField, TextField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Road } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { hasRoadErrors, ROAD_CATEGORIES, ROAD_CODE_MAX, ROAD_NAME_MAX, ROAD_OWNERS, ROAD_SPEED_MAX, ROAD_SPEED_MIN, validateRoadDraft, type RoadDraft } from "@/app/smartrotom/gobierno/_utils/viaria/roads"
import { useOrder } from "../ui"

/** Writes a road into the register: its code, its name, whose it is and the limit asked for. */
export function RoadDialog({ desk, road, onClose, onDone }: { desk: ViariaDesk; road: Road | null; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("boletin.viaria.vias.form")
  const tk = useTranslations("boletin.viaria.category")
  const to = useTranslations("boletin.viaria.owner")
  const [draft, setDraft] = React.useState<RoadDraft>(
    road ? { code: road.code, name: road.name, category: road.category, owner: road.owner, speed: road.requestedSpeed == null ? "" : String(road.requestedSpeed) } : { code: "", name: "", category: "nacional", owner: "teras", speed: "" },
  )
  const [tried, setTried] = React.useState(false)
  const { problem, give } = useOrder()
  const errors = validateRoadDraft(draft, desk.net.roads, road?.id ?? null)
  const set = (patch: Partial<RoadDraft>) => setDraft({ ...draft, ...patch })
  return (
    <Dialog
      title={road ? t("edit", { road: road.code }) : t("new")}
      okLabel={t("save")}
      busy={desk.busy}
      blockError={problem}
      onOk={() => {
        setTried(true)
        if (!hasRoadErrors(errors)) void give(desk.saveRoad(road?.id ?? null, draft), onDone)
      }}
      onClose={onClose}
    >
      <div className="cols c2">
        <TextField label={t("code")} value={draft.code} onChange={(code) => set({ code })} maxLength={ROAD_CODE_MAX} disabled={road !== null} hint={road ? t("codeFixed") : t("codeHint")} error={tried && errors.code ? t(`codeError.${errors.code}`) : undefined} />
        <TextField label={t("speed")} value={draft.speed} onChange={(speed) => set({ speed: speed.replace(/[^\d]/g, "") })} hint={t("speedHint")} error={tried && errors.speed ? t("speedError", { min: ROAD_SPEED_MIN, max: ROAD_SPEED_MAX }) : undefined} />
      </div>
      <TextField label={t("name")} value={draft.name} onChange={(name) => set({ name })} maxLength={ROAD_NAME_MAX} error={tried && errors.name ? t(`nameError.${errors.name}`) : undefined} />
      <div className="cols c2">
        <SelectField label={t("category")} value={draft.category} onChange={(v) => set({ category: v as RoadDraft["category"] })} options={ROAD_CATEGORIES.map((c) => ({ value: c, label: tk(c) }))} />
        <SelectField label={t("owner")} value={draft.owner} onChange={(v) => set({ owner: v as RoadDraft["owner"] })} options={ROAD_OWNERS.map((o) => ({ value: o, label: to(o) }))} />
      </div>
    </Dialog>
  )
}
