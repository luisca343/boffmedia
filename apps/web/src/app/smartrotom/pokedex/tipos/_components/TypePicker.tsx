"use client"
import type { CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { TypeGlyph } from "../../_components/ui"
import { ALL_TYPES, TYPE_COLORS, TYPE_LABEL_KEYS } from "../../_utils/typeColors"
import { pickType } from "../_utils/effectiveness"

export const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-pk-primary-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0d13]"

/**
 * All 18 types as one grid of toggles, so picking a typing is one or two taps instead of two
 * 18-item dropdowns (see `pickType` for the rules).
 */
export function TypePicker({ selected, onChange }: { selected: string[]; onChange: (next: string[]) => void }) {
  const t = useTranslations("pokedex")

  return (
    <div role="group" aria-label={t("tipos.pickAria")} className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 xl:grid-cols-9">
      {ALL_TYPES.map((tp) => {
        const on = selected.includes(tp)
        const order = selected.indexOf(tp) + 1
        return (
          <button
            key={tp}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(pickType(selected, tp))}
            style={{ "--tc": TYPE_COLORS[tp] } as CSSProperties}
            className={`group relative flex h-10 min-w-0 items-center gap-1.5 rounded-lg px-2 text-left text-[0.75rem] sm:gap-2 sm:px-2.5 sm:text-[0.8125rem] font-semibold transition-colors ${FOCUS} ${
              on
                ? "bg-[color-mix(in_oklab,var(--tc)_30%,#0a0d13)] text-white shadow-[inset_0_0_0_1.5px_var(--tc)]"
                : "bg-white/[0.03] text-pk-surface-200 hover:bg-white/[0.06] hover:text-pk-surface-50"
            }`}
          >
            <span
              aria-hidden="true"
              className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-white sm:h-6 sm:w-6"
              style={{ background: on ? "var(--tc)" : "color-mix(in oklab, var(--tc) 70%, #0a0d13)" }}
            >
              <TypeGlyph type={tp} size={13} />
            </span>
            <span className="truncate">{t(TYPE_LABEL_KEYS[tp])}</span>
            {on && selected.length > 1 && (
              <span aria-hidden="true" className="ml-auto hidden text-[0.6875rem] sm:inline font-bold tabular-nums text-white/70">
                {order}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
