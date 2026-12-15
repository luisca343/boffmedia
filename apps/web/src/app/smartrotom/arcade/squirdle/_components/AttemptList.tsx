import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WordlePokemon } from "../_hooks/useGetWordlePokemon"
import { MAX_GUESSES } from "../_utils/compare"
import { AttemptRow, EmptyAttemptRow, ROW_GRID } from "./AttemptRow"

export interface AttemptListProps {
  guesses: WordlePokemon[]
  target: WordlePokemon
  /** The round has ended (solved or out of attempts). */
  over: boolean
  won: boolean
  nameOf: (raw: string) => string
}

/**
 * The board: seven rows, one per attempt, the next one marked «Tu intento». After the
 * seventh miss the answer is revealed as an eighth row. A real table, so a screen reader
 * walks it row by row: Pokémon, Gen, Tipo 1, Tipo 2, Altura, Peso.
 */
export function AttemptList({ guesses, target, over, won, nameOf }: AttemptListProps) {
  const t = useTranslations("arcade")
  const heads = [
    t("squirdle.columns.pokemon"),
    t("squirdle.columns.gen"),
    t("squirdle.columns.type1"),
    t("squirdle.columns.type2"),
    t("squirdle.columns.height"),
    t("squirdle.columns.weight"),
  ]

  return (
    <div role="table" aria-label={t("squirdle.tableAria")} className="flex flex-col gap-1.5 arw-1800:gap-[5px]">
      <div role="row" className={cn(ROW_GRID, "arq-699:hidden")}>
        {heads.map((head, i) => (
          <span
            key={head}
            role="columnheader"
            className={cn("font-ar-mono text-[11.5px] text-[#c9a57a]", i === 0 ? "pl-11 text-left" : "text-center")}
          >
            {head}
          </span>
        ))}
      </div>

      {Array.from({ length: MAX_GUESSES }, (_, i) => {
        const guess = guesses[i]
        if (!guess) return <EmptyAttemptRow key={i} num={String(i + 1)} current={!over && i === guesses.length} />
        return (
          <AttemptRow
            key={`${guess.name}-${i}`}
            num={String(i + 1)}
            guess={guess}
            target={target}
            name={nameOf(guess.name)}
            mode={won && guess.name === target.name ? "win" : undefined}
          />
        )
      })}

      {over && !won && <AttemptRow num="=" guess={target} target={target} name={nameOf(target.name)} mode="rev" />}
    </div>
  )
}
