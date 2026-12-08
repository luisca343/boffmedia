import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { TYPES, TYPE_SKIN } from "../_utils/sudoku"

export interface TypePadProps {
  onSelect: (type: string) => void
  /** In notes mode a tap pencils the type in instead of committing it. */
  isNotesMode: boolean
}

/**
 * The nine type keys, numbered 1-9 like the keyboard keys that do the same.
 * Three columns of 52px (room for "Eléctrico"): the pad sits beside the 9×9 board whenever the screen
 * has the 164px for it and wraps under it when not.
 */
export function TypePad({ onSelect, isNotesMode }: TypePadProps) {
  const t = useTranslations("arcade")
  const tPokedex = useTranslations("pokedex")
  return (
    <div role="group" aria-label={t("typedoku.padLabel")} className="grid w-[10.25rem] shrink-0 grid-cols-3 gap-1">
      {TYPES.map((type, i) => (
        <button
          key={type}
          type="button"
          onClick={() => onSelect(type)}
          className={cn(
            "ar-lift flex h-11 flex-col items-center justify-center rounded-lg border px-0.5 leading-tight",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ar-cyan",
            TYPE_SKIN[type],
            isNotesMode && "border-dashed",
          )}
        >
          <span className="font-ar-mono text-[0.8125rem] font-bold">{i + 1}</span>
          <span className="max-w-full truncate font-ar text-[0.6875rem] font-semibold tracking-tight">
            {tPokedex(`type_${type.toLowerCase()}`)}
          </span>
        </button>
      ))}
    </div>
  )
}
