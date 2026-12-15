"use client"

import { useEffect, useId, type FormEvent, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button } from "../../_components/ui"
import type { WordlePokemon } from "../_hooks/useGetWordlePokemon"

export interface GuessInputProps {
  value: string
  onChange: (value: string) => void
  /** Probar: guess the name in the field, or complete it with the highlighted match. */
  onSubmit: () => void
  /** At most six matches, once two letters are in. */
  suggestions: WordlePokemon[]
  /** The highlighted match (arrows move it). */
  highlight: number
  onMove: (step: 1 | -1) => void
  onPick: (pokemon: WordlePokemon) => void
  onClear: () => void
  nameOf: (raw: string) => string
  /** Names already in the board: they stay in the list, struck out. */
  tried: ReadonlySet<string>
}

/**
 * The guess field: an ARIA combobox over a listbox. Typing two letters opens up to six
 * matches (name, Gen, types); ArrowDown / ArrowUp move the highlight (announced through
 * `aria-activedescendant`), Enter picks the highlighted match or guesses the name in the
 * field, Escape clears. Focus never leaves the input: an option is picked with a click
 * that does not blur it.
 */
export function GuessInput({
  value,
  onChange,
  onSubmit,
  suggestions,
  highlight,
  onMove,
  onPick,
  onClear,
  nameOf,
  tried,
}: GuessInputProps) {
  const t = useTranslations("arcade")
  const tPokedex = useTranslations("pokedex")
  const listId = useId()
  const open = suggestions.length > 0
  const active = open ? Math.min(highlight, suggestions.length - 1) : -1
  const optionId = (i: number) => `${listId}-o${i}`

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!open) return
      e.preventDefault()
      onMove(e.key === "ArrowDown" ? 1 : -1)
    } else if (e.key === "Escape") {
      e.preventDefault()
      onClear()
    }
  }

  useEffect(() => {
    if (active < 0) return
    document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" })
  }, [active])

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex min-w-0 flex-[1.2_1_300px] items-stretch gap-2 arq-699:flex-wrap"
    >
      <label htmlFor={`${listId}-in`} className="sr-only">
        {t("squirdle.guessInput.ariaLabel")}
      </label>
      <input
        id={`${listId}-in`}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("squirdle.guessInput.placeholder")}
        className={cn(
          "min-h-[58px] min-w-0 flex-1 rounded-[10px] border-[3px] border-[#8d9399] bg-[#f6e7c8] px-3.5 font-ar text-[17px] font-semibold text-[#2a1512]",
          "placeholder:text-[#75624d] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a]",
          "arq-699:min-h-[52px] arq-699:basis-full",
        )}
      />
      <Button type="submit" variant="accent" size="lg" className="arq-699:min-h-[52px] arq-699:basis-full">
        {t("squirdle.guessInput.guess")}
      </Button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("squirdle.guessInput.listAria")}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-[6] m-0 flex list-none flex-col gap-0.5 rounded-[10px] border-[3px] border-[#0c0504] bg-[#f6e7c8] p-1.5 shadow-[0_10px_0_-4px_rgb(0_0_0/.55)] arq-699:top-[58px]"
        >
          {suggestions.map((pokemon, i) => {
            const used = tried.has(pokemon.name)
            const types = [pokemon.type1, pokemon.type2].filter(Boolean).map((ty) => tPokedex(`type_${ty}`))
            return (
              <li
                key={pokemon.name}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                // Keep focus in the input: picking never blurs it first.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(pokemon)}
                className={cn(
                  "flex min-h-11 w-full cursor-pointer items-baseline justify-between gap-2.5 rounded-md px-2.5 py-2 text-left text-[#2a1512] hover:bg-[#ffd77a]",
                  i === active && "bg-[#ffd77a]",
                )}
              >
                <b className={cn("font-ar text-[16px]", used && "text-[#75624d] line-through")}>{nameOf(pokemon.name)}</b>
                <small className="text-right font-ar-mono text-[12px] text-[#6b4a35]">
                  {t("squirdle.gen", { gen: pokemon.gen })} · {types.join(" / ")}
                  {used && <span className="sr-only"> ({t("squirdle.alreadyTried")})</span>}
                </small>
              </li>
            )
          })}
        </ul>
      )}
    </form>
  )
}
