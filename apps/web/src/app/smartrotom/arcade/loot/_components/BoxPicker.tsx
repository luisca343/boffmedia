"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { ResolvedBox } from "../../_utils/inventory"
import { BoxArt } from "../../_components/BoxArt"
import { Led } from "../../_components/ui"

/**
 * Where a box comes from, as far as the config backs it. Only the Entrenador box is a
 * prize of the day; nothing proves how the other two are earned, so they say only that the
 * player has none (owner answer OA4).
 */
export const boxSourceKey = (boxId: string) =>
  boxId === "trainer_box" ? ("cajas.source.trainer" as const) : ("cajas.source.none" as const)

export interface BoxPickerProps {
  boxes: ResolvedBox[]
  owned: Record<string, number>
  selectedId: string
  onSelect: (id: string) => void
  /** A run is in flight: the picker holds still so the reel does not change under it. */
  disabled?: boolean
}

/** The three boxes as cards on the machine: art, name, how many you hold, a LED count. */
export function BoxPicker({ boxes, owned, selectedId, onSelect, disabled }: BoxPickerProps) {
  const t = useTranslations("arcade")
  return (
    <div role="group" aria-label={t("cajas.picker.label")} className="grid grid-cols-3 gap-2.5 arq-699:gap-1.5">
      {boxes.map((box) => {
        const n = owned[box.id] ?? 0
        const on = box.id === selectedId
        return (
          <button
            key={box.id}
            type="button"
            aria-pressed={on}
            disabled={disabled && !on}
            onClick={() => onSelect(box.id)}
            className={cn(
              "grid min-h-[56px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left",
              "arq-699:grid-cols-1 arq-699:justify-items-center arq-699:px-1 arq-699:text-center",
              on
                ? "border-[#fff3c4] bg-gradient-to-b from-[#ffd77a] to-[#ffb52e] text-ar-acc-ink shadow-[0_0_0_2px_#0c0504,0_0_calc(22px*var(--ar-glow))_rgb(255_194_74/.6)]"
                : "border-[#2a0907] bg-[#3f0f0b] text-[#f8ead0] shadow-[inset_0_-3px_0_rgb(0_0_0/.3)] hover:bg-[#571712] disabled:opacity-60",
            )}
          >
            <span aria-hidden className={cn("inline-flex", n === 0 && "opacity-50")}>
              <BoxArt boxId={box.id} size={40} />
            </span>
            <span className="flex min-w-0 flex-col">
              <b className="font-ar-display text-[15px] font-normal leading-tight arq-699:text-[13px]">{box.name}</b>
              <small className="font-ar text-[13px] opacity-90 arq-699:text-[12px]">
                {n > 0 ? t("cajas.picker.have", { count: n }) : t("cajas.picker.none")}
              </small>
            </span>
            <span aria-hidden>
              <Led value={String(n).padStart(2, "0")} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
