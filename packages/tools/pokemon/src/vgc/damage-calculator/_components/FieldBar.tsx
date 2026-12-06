"use client"

import { useVgcT } from "../../i18n";
import { TogglePill } from "./ui/TogglePill"
import { ATK_COLOR, DEF_COLOR } from "./ui/theme"
import type { CalcField, SideConditions } from "../_types/calculator"

const WEATHERS = ["Sun", "Rain", "Sand", "Snow"] as const
const TERRAINS = ["Electric", "Grassy", "Psychic", "Misty"] as const

interface Props {
  field: CalcField
  setField: (patch: Partial<CalcField>) => void
  setAtkSide: (patch: Partial<SideConditions>) => void
  setDefSide: (patch: Partial<SideConditions>) => void
}

// compact field controls for the matrix view.
export function FieldBar({ field, setField, setAtkSide, setDefSide }: Props) {
  const t = useVgcT("calc.field")
  const Divider = () => <span className="w-px self-stretch bg-line" aria-hidden="true" />
  return (
    <div className="mb-4 flex flex-wrap items-center gap-[0.625rem] border border-solid border-line bg-panel px-[0.875rem] py-[0.625rem]">
      <div className="flex flex-wrap gap-[0.3125rem]" role="group" aria-label={t("format")}>
        <TogglePill selected={field.format === "Doubles"} label={t("doubles")} onClick={() => setField({ format: "Doubles" })} />
        <TogglePill selected={field.format === "Singles"} label={t("singles")} onClick={() => setField({ format: "Singles" })} />
      </div>
      <Divider />
      <div className="flex flex-wrap gap-[0.3125rem]" role="group" aria-label={t("weather")}>
        {WEATHERS.map((w) => (
          <TogglePill key={w} selected={field.weather === w} label={t(`weathers.${w}`)} onClick={() => setField({ weather: field.weather === w ? "None" : w })} />
        ))}
      </div>
      <Divider />
      <div className="flex flex-wrap gap-[0.3125rem]" role="group" aria-label={t("terrain")}>
        {TERRAINS.map((tr) => (
          <TogglePill key={tr} selected={field.terrain === tr} label={t(`terrains.${tr}`)} onClick={() => setField({ terrain: field.terrain === tr ? "None" : tr })} />
        ))}
      </div>
      <Divider />
      <div className="flex flex-wrap gap-[0.3125rem]" role="group" aria-label={t("conditions")}>
        <TogglePill selected={field.trickRoom} label={t("pill.Trick Room")} onClick={() => setField({ trickRoom: !field.trickRoom })} />
        <TogglePill selected={field.attackerSide.helpingHand} label={t("pill.Helping Hand")} tone={ATK_COLOR} onClick={() => setAtkSide({ helpingHand: !field.attackerSide.helpingHand })} />
        <TogglePill selected={field.attackerSide.tailwind} label={t("pill.Tailwind")} tone={ATK_COLOR} onClick={() => setAtkSide({ tailwind: !field.attackerSide.tailwind })} />
        <TogglePill selected={field.defenderSide.reflect} label={t("pill.Reflect")} tone={DEF_COLOR} onClick={() => setDefSide({ reflect: !field.defenderSide.reflect })} />
        <TogglePill selected={field.defenderSide.lightScreen} label={t("pill.Light Screen")} tone={DEF_COLOR} onClick={() => setDefSide({ lightScreen: !field.defenderSide.lightScreen })} />
      </div>
    </div>
  )
}
