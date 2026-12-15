import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { TypeCount, TypeStatus } from "../_utils/compare"

export interface TypeTrackerProps {
  types: string[]
  statuses: Record<string, TypeStatus>
  /** Whether the guesses have shown the hidden creature has one type or two. */
  count: TypeCount
}

// correct = lit green, present = amber (the other slot), incorrect = struck out, possible = quiet.
const STATUS_SKIN: Record<TypeStatus, string> = {
  possible: "border-[#5e3526] bg-[#1f0e08] text-[#f0dcc0]",
  correct:
    "border-[#c9ffd9] bg-[#5fd08a] text-[#06220f] shadow-[0_0_calc(12px*var(--ar-glow))_rgb(95_208_138/.6)]",
  present:
    "border-[#fff3c4] bg-[#ffc24a] text-[#2a1403] shadow-[0_0_calc(12px*var(--ar-glow))_rgb(255_194_74/.6)]",
  incorrect: "border-dashed border-[#3a1d12] bg-transparent text-[#8f7160] line-through",
}

/** What every guess so far has proved about each of the 18 types, and about one type or two. */
export function TypeTracker({ types, statuses, count }: TypeTrackerProps) {
  const t = useTranslations("arcade")
  const tPokedex = useTranslations("pokedex")

  return (
    <section className="flex flex-col gap-2.5 arw-1800:gap-2">
      <h2 className="font-ar-display text-[15px] font-normal leading-tight text-ar-ink">{t("squirdle.typeTracker.title")}</h2>
      <ul
        aria-label={t("squirdle.typeTracker.ariaLabel")}
        className="m-0 grid list-none grid-cols-3 gap-[5px] rounded-[10px] border-[3px] border-[#8d9399] bg-[#0a0403] p-2.5 arq-1099:grid-cols-6 arq-699:grid-cols-3 arw-1800:p-2"
      >
        {types.map((type) => {
          const status = statuses[type] ?? "possible"
          return (
            <li
              key={type}
              className={cn(
                "grid min-h-[30px] place-items-center rounded-[5px] border-2 px-0.5 text-center font-ar text-[12px] font-bold",
                STATUS_SKIN[status],
              )}
            >
              {tPokedex(`type_${type}`)}
              <span className="sr-only">: {t(`squirdle.typeTracker.status.${status}`)}</span>
            </li>
          )
        })}
      </ul>
      <p className={cn("m-0 font-ar text-[13.5px]", count ? "font-bold text-ar-ink" : "text-[#e2c9a0]")}>
        {count === "double"
          ? t("squirdle.typeTracker.doubleType")
          : count === "single"
            ? t("squirdle.typeTracker.singleType")
            : t("squirdle.typeTracker.unknown")}
      </p>
    </section>
  )
}
