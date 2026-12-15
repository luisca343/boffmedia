import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { RowColInfo } from "../types"
import BombBurst from "./VoltorbIcon"

export interface HintCellProps {
  info?: RowColInfo
  /** «Fila 1», «Columna 3»: announced with the figures, since the marker itself is two bare numbers. */
  label: string
  /** Column markers are square, like the cards above them. */
  square?: boolean
}

const two = (n: number) => String(n).padStart(2, "0")

/**
 * The marker at the end of a row or the foot of a column: the sum of its cards and how many
 * bombs it hides. It is the only clue the player gets about what is face down.
 */
export default function HintCell({ info, label, square }: HintCellProps) {
  const t = useTranslations("arcade")
  const sum = info?.coins ?? 0
  const bombs = info?.voltorbs ?? 0
  return (
    <div
      role="img"
      aria-label={t("voltorb.hintAria", { label, sum, bombs })}
      className={cn(
        "ar-ledbox min-w-0 flex-col gap-px !p-0.5 !min-h-0 !rounded-lg",
        square && "aspect-square",
      )}
    >
      <b aria-hidden className="ar-led-n font-ar-mono text-[21px] arq-699:text-[17px]">
        {two(sum)}
      </b>
      <span aria-hidden className="flex items-center gap-1 text-[#ff8a75] arq-699:gap-0.5">
        <BombBurst className="h-3 w-3 arq-699:h-2.5 arq-699:w-2.5" />
        <b className="ar-led-n !text-[#ff8a75] font-ar-mono text-[15px] arq-699:text-[13px]">{bombs}</b>
      </span>
    </div>
  )
}
