"use client"

import { useVgcT } from "../../i18n";
import { Chip } from "@boffmedia/ui"
import { Combobox } from "./ui/Combobox"
import { NumberStepper } from "./ui/NumberStepper"
import { Select } from "./ui/controls"
import { TypeBadge } from "./ui/TypeBadge"
import { TYPE_NAMES_EN } from "./ui/theme"
import type { CalcMove } from "../_types/calculator"
import type { MoveData } from "../_hooks/usePokemonData"

const MOVE_TYPES: string[] = [...TYPE_NAMES_EN]

// move combobox + BP / type / category / crit.
export function MoveRow({
  move,
  idx,
  side,
  moveMap,
  moveNames,
  onChange,
}: {
  move: CalcMove
  idx: number
  side: "atk" | "def"
  moveMap: Map<string, MoveData>
  moveNames: string[]
  onChange: (move: CalcMove) => void
}) {
  const t = useVgcT("calc.panel")
  const getMoves = (q: string) =>
    moveNames
      .filter((n) => !q || n.toLowerCase().includes(q))
      .slice(0, 16)
      .map((n) => moveMap.get(n))
      .filter((m): m is MoveData => !!m)

  const catOptions = [
    { value: "Physical", label: t("categoryPhysical") },
    { value: "Special", label: t("categorySpecial") },
    { value: "Status", label: t("categoryStatus") },
  ]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6.75rem_5.375rem_3.875rem_2.5rem] items-center gap-1.5 max-[560px]:grid-cols-[minmax(0,1fr)_6.75rem_2.5rem]">
      <Combobox<MoveData>
        value={move.name}
        placeholder={t("movePlaceholder", { n: idx + 1 })}
        aria-label={t("movePlaceholder", { n: idx + 1 })}
        alignRight={side === "def"}
        getItems={getMoves}
        itemKey={(it) => it.name}
        onPick={(it) => onChange({ name: it.name, bp: it.basePower, type: it.type, category: it.category, crit: move.crit })}
        renderItem={(it) => (
          <>
            <TypeBadge type={it.type} small />
            <span>{it.name}</span>
            <span className="tail">{it.basePower || "—"}</span>
          </>
        )}
      />
      <NumberStepper value={move.bp} min={0} max={250} step={5} aria-label={t("basePower")} onChange={(v) => onChange({ ...move, bp: v })} />
      <div className="max-[560px]:hidden">
        <Select value={move.type} options={MOVE_TYPES} size="sm" aria-label={t("moveType")} onChange={(v) => onChange({ ...move, type: v })} />
      </div>
      <div className="max-[560px]:hidden">
        <Select
          value={move.category}
          options={catOptions}
          size="sm"
          aria-label={t("moveCategory")}
          onChange={(v) => onChange({ ...move, category: v as CalcMove["category"] })}
        />
      </div>
      <span className="contents" title={t("moveCrit")}>
        <Chip selected={move.crit} tone="warn" size="sm" className="w-full justify-center px-0" onClick={() => onChange({ ...move, crit: !move.crit })}>
          <span aria-hidden="true">C</span>
          <span className="sr-only">{t("moveCrit")}</span>
        </Chip>
      </span>
    </div>
  )
}
