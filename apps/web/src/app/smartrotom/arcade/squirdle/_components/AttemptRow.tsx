import { useFormatter, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WordlePokemon } from "../_hooks/useGetWordlePokemon"
import { numberFeedback, typeFeedback } from "../_utils/compare"
import { toneForType } from "../_utils/creature"
import { FeedbackCell } from "./FeedbackCell"

/** The columns: the name, then Gen, Tipo 1, Tipo 2, Altura, Peso. On a phone the name takes its own line. */
export const ROW_GRID =
  "grid grid-cols-[minmax(190px,1.7fr)_.6fr_1fr_1fr_.9fr_.9fr] gap-1.5 arq-699:grid-cols-[.6fr_1fr_1fr_.9fr_.9fr] arq-699:gap-1 arw-1800:gap-[5px]"

const NAME_CELL =
  "flex min-h-[46px] min-w-0 items-center gap-2 rounded-lg border-2 px-[10px] py-1 pl-[7px] arq-699:col-span-full arq-699:min-h-10 arw-1100:min-h-[44px] arw-1800:min-h-[38px]"

export interface AttemptRowProps {
  /** The attempt this row holds, 1 to 7; the revealed answer is `"="`. */
  num: string
  guess: WordlePokemon
  target: WordlePokemon | null
  name: string
  /** `win`: the guess that solved it. `rev`: the answer shown after the seventh miss. */
  mode?: "win" | "rev"
}

/** One guess: its name and a verdict per comparable attribute. */
export function AttemptRow({ num, guess, target, name, mode }: AttemptRowProps) {
  const t = useTranslations("arcade")
  const tPokedex = useTranslations("pokedex")
  const format = useFormatter()
  const dec = (v: number) => format.number(v, { maximumFractionDigits: 2 })

  return (
    <div
      role="row"
      className={cn(
        ROW_GRID,
        mode === "rev" && "mt-1.5 border-t-2 border-dashed border-[#8d9399] pt-2.5 arw-1800:mt-[3px] arw-1800:pt-[7px]",
      )}
    >
      <span
        role="cell"
        className={cn(
          NAME_CELL,
          "bg-[#1f0e08]",
          mode === "win"
            ? "border-[#5fd08a] shadow-[0_0_calc(18px*var(--ar-glow))_rgb(95_208_138/.55)]"
            : mode === "rev"
              ? "border-ar-acc"
              : "border-[#4a2a1f]",
        )}
      >
        <i
          aria-hidden
          className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full border-2 border-[#0c0504] bg-[linear-gradient(#f6e7c8,#c9b48a)] font-ar-display text-[13px] not-italic leading-none text-[#2a1403]"
        >
          {num}
        </i>
        <span
          aria-hidden
          className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-[#0c0504] shadow-[inset_-3px_-3px_0_rgb(0_0_0/.25)]"
          style={{ backgroundColor: toneForType(guess.type1) }}
        />
        <b className="min-w-0 truncate font-ar text-[14.5px] leading-[1.15] text-ar-ink">{name}</b>
      </span>

      <FeedbackCell label={t("squirdle.columns.gen")} fb={numberFeedback(guess.gen, target?.gen ?? guess.gen)}>
        {guess.gen}
      </FeedbackCell>
      <FeedbackCell label={t("squirdle.columns.type1")} fb={typeFeedback(guess.type1, 1, target)}>
        {guess.type1 ? tPokedex(`type_${guess.type1}`) : t("squirdle.none")}
      </FeedbackCell>
      <FeedbackCell label={t("squirdle.columns.type2")} fb={typeFeedback(guess.type2, 2, target)}>
        {guess.type2 ? tPokedex(`type_${guess.type2}`) : t("squirdle.none")}
      </FeedbackCell>
      <FeedbackCell label={t("squirdle.columns.height")} fb={numberFeedback(guess.height, target?.height ?? guess.height)}>
        {dec(guess.height)} m
      </FeedbackCell>
      <FeedbackCell label={t("squirdle.columns.weight")} fb={numberFeedback(guess.weight, target?.weight ?? guess.weight)}>
        {dec(guess.weight)} kg
      </FeedbackCell>
    </div>
  )
}

/** A row not played yet. `current` is the one the next guess lands in. */
export function EmptyAttemptRow({ num, current }: { num: string; current?: boolean }) {
  const t = useTranslations("arcade")
  const labels = ["gen", "type1", "type2", "height", "weight"] as const

  return (
    <div role="row" className={cn(ROW_GRID, !current && "arq-699:hidden")}>
      <span
        role="cell"
        className={cn(
          NAME_CELL,
          "border-dashed text-[#a58470]",
          current ? "border-solid border-ar-acc bg-[#1f0e08] text-ar-acc" : "border-[#4a2a1f]",
        )}
      >
        <i
          aria-hidden
          className={cn(
            "grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full border-2 border-[#0c0504] font-ar-display text-[13px] not-italic leading-none",
            current ? "bg-[linear-gradient(#ffd77a,#ffb52e)] text-[#2a1403]" : "border-[#4a2a1f] bg-[#3a1d12] text-[#c9a57a]",
          )}
        >
          {num}
        </i>
        {current && <b className="font-ar text-[14.5px]">{t("squirdle.yourGuess")}</b>}
      </span>
      {labels.map((key) => (
        <span
          key={key}
          role="cell"
          aria-label={t(`squirdle.columns.${key}`)}
          className={cn(
            "min-h-[46px] rounded-lg border-2 border-dashed border-[#4a2a1f] arw-1100:min-h-[44px] arw-1800:min-h-[38px]",
            current && "arq-699:hidden",
          )}
        />
      ))}
    </div>
  )
}
