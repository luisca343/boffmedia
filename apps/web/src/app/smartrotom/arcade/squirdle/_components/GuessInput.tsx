"use client"

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Icon, Input, PixelArt } from "../../_components/ui"
import type { WordlePokemon } from "../_hooks/useGetWordlePokemon"
import { MAX_GUESSES } from "../_utils/compare"
import { creatureSprite, toneForType } from "../_utils/creature"

export interface GuessInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  suggestions: WordlePokemon[]
  onPick: (pokemon: WordlePokemon) => void
  nameOf: (raw: string) => string
  attempt: number
  disabled?: boolean
}

/** The console: type a creature, pick it from the autocomplete, fire the guess. */
export function GuessInput({
  value,
  onChange,
  onSubmit,
  suggestions,
  onPick,
  nameOf,
  attempt,
  disabled,
}: GuessInputProps) {
  const t = useTranslations("arcade")
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState(-1)
  const [dismissed, setDismissed] = useState(false)
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined)

  const open = suggestions.length > 0 && !disabled && !dismissed
  const optionId = (i: number) => `${listId}-opt-${i}`

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  const handleChange = (next: string) => {
    setActive(-1)
    setDismissed(false)
    onChange(next)
  }

  const pick = (pokemon: WordlePokemon) => {
    setActive(-1)
    onPick(pokemon)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open) return
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      const step = e.key === "ArrowDown" ? 1 : -1
      setActive((current) => (current + step + suggestions.length) % suggestions.length)
    } else if (e.key === "Enter" && active >= 0 && suggestions[active]) {
      e.preventDefault()
      pick(suggestions[active])
    } else if (e.key === "Escape") {
      e.preventDefault()
      setActive(-1)
      setDismissed(true)
    }
  }

  // The list opens downward: cap it to the space left under it, so in a short
  // window it scrolls instead of falling below the fold.
  useEffect(() => {
    if (!open) return
    const measure = () => {
      const list = listRef.current
      if (!list) return
      const space = window.innerHeight - list.getBoundingClientRect().top - 12
      setMaxHeight(Math.max(112, Math.min(256, Math.floor(space))))
    }
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [open, suggestions])

  useEffect(() => {
    if (active < 0) return
    document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" })
  }, [active])

  return (
    <form onSubmit={handleSubmit} className="relative">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span
            aria-hidden
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ar-cyan"
          >
            <Icon.Search s={16} />
          </span>
          <Input
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("squirdle.guessInput.placeholder")}
            aria-label={t("squirdle.guessInput.ariaLabel")}
            autoComplete="off"
            disabled={disabled}
            className={cn(
              "border-ar-cyan/40 pl-10 pr-[6.5rem] font-ar text-[0.875rem]",
              "shadow-[inset_0_0_22px_rgb(var(--ar-cyan)/.15)]",
            )}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-ar-display text-[0.6875rem] text-ar-ink-muted"
          >
            {Math.min(attempt, MAX_GUESSES)} / {MAX_GUESSES}
          </span>
        </div>
        <Button type="submit" variant="cyan" size="md" disabled={disabled}>
          {t("squirdle.guessInput.guess")}
        </Button>
      </div>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={t("squirdle.guessInput.ariaLabel")}
          style={maxHeight ? { maxHeight } : undefined}
          className={cn(
            "ar-scroll absolute inset-x-0 top-[calc(100%_+_6px)] z-20 max-h-64 m-0 list-none overflow-y-auto rounded-[10px] border border-ar-cyan/30 p-1.5",
            "bg-[linear-gradient(180deg,rgb(12_7_38/.98),rgb(6_3_22/.98))] shadow-[0_20px_50px_-16px_rgb(0_0_0/.8)]",
          )}
        >
          {suggestions.map((pokemon, i) => (
            <li
              key={pokemon.name}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              // Keep focus in the input: a click picks without a blur first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(pokemon)}
              className={cn(
                "ar-lift flex w-full cursor-pointer items-center gap-2.5 rounded-[7px] border border-transparent px-2.5 py-2 text-left",
                "hover:border-ar-cyan/35 hover:bg-[linear-gradient(90deg,rgb(var(--ar-cyan)/.16),transparent)]",
                i === active &&
                  "border-ar-cyan/35 bg-[linear-gradient(90deg,rgb(var(--ar-cyan)/.16),transparent)]",
              )}
            >
              <PixelArt sprite={creatureSprite(toneForType(pokemon.type1))} scale={2} />
              <span className="flex-1 truncate font-ar text-[0.875rem] font-semibold text-ar-ink-dim">
                {nameOf(pokemon.name)}
              </span>
              <span className="font-ar-display text-[0.6875rem] text-ar-ink-muted">
                {t("squirdle.gen", { gen: pokemon.gen })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
