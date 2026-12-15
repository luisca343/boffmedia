import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { TYPES, TYPE_SKIN } from "../_utils/sudoku"

export interface TypePadProps {
  onSelect: (type: string) => void
  /** In notes mode a tap pencils the type in instead of committing it. */
  isNotesMode: boolean
}

/**
 * The nine type keys, numbered 1-9 like the keyboard keys that do the same: three columns of
 * lacquered keys, 60px tall (44px on a phone, the touch minimum). It fills whatever column
 * the page gives it.
 */
export function TypePad({ onSelect, isNotesMode }: TypePadProps) {
  const t = useTranslations("arcade")
  const tPokedex = useTranslations("pokedex")
  return (
    <div role="group" aria-label={t("typedoku.padLabel")} className="grid w-full grid-cols-3 gap-1.5">
      {TYPES.map((type, i) => (
        <button
          key={type}
          type="button"
          onClick={() => onSelect(type)}
          className={cn(
            "flex h-[3.75rem] flex-col items-center justify-center rounded-lg border-2 px-0.5 leading-tight arq-699:h-11",
            "shadow-[inset_0_-4px_0_rgb(0_0_0/.3)] active:translate-y-px",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ar-ink",
            TYPE_SKIN[type],
            isNotesMode && "border-dashed",
          )}
        >
          <span className="font-ar-mono text-[0.9375rem] font-bold">{i + 1}</span>
          <span className="max-w-full truncate font-ar text-[0.6875rem] font-bold tracking-tight">
            {tPokedex(`type_${type.toLowerCase()}`)}
          </span>
        </button>
      ))}
    </div>
  )
}
