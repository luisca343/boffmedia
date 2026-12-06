"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokemonNameElement, PokemonSprite } from "../../../_components/PokemonSprite"
import { StatusIconv2 } from "../../../_components/StatusIcon"
import { getForm, PokedexStatus } from "../../../dexUtils"

const SPRITE = 72

const card =
  "relative flex w-[7.5rem] shrink-0 flex-col items-center gap-1 rounded-xl px-2 pb-2.5 pt-2 text-center transition-colors"
const currentCard =
  "bg-[color-mix(in_oklab,var(--pk-accent-ui,#fb923c)_12%,transparent)] shadow-[inset_0_0_0_1px_var(--pk-accent-ui,#fb923c)]"
const linkCard =
  "hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pk-accent-ui,#fb923c)]"

/**
 * One stage of the evolution chain. The whole card is the link (the current entry is not a link),
 * and every card has the same width so the stages line up in columns. The seen/caught mark sits
 * in the card's corner rather than on top of the sprite.
 */
export function EvoNodeCard({ dex, form, current }: { dex: number; form: string; current: boolean }) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const status = getPokemonStatus(dex, form)
  const formLabel = form !== "base" ? getForm(form, t) || form : null

  const body = (
    <>
      <span className="absolute right-1.5 top-1.5 flex">
        <StatusIconv2 status={status} palette="none" width={48} height={48} />
      </span>
      <div className="grid h-[4.5rem] w-[4.5rem] place-items-center rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,.06),transparent)]">
        <PokemonSprite id={dex} form={form} palette="none" width={SPRITE} height={SPRITE} hide={true} />
      </div>
      <div className="leading-tight [&>span]:text-[0.8125rem] [&>span]:font-semibold [&>span]:text-pk-surface-50">
        <PokemonNameElement id={dex} form={form} palette="none" hide={status === PokedexStatus.UNSEEN} />
      </div>
      <span className="font-pk-mono text-[0.6875rem] text-pk-surface-500">
        #{String(dex).padStart(4, "0")}
        {formLabel && ` · ${formLabel}`}
      </span>
    </>
  )

  if (current) {
    return (
      <div aria-current="page" className={`${card} ${currentCard}`}>
        {body}
      </div>
    )
  }
  return (
    <Link href={`/smartrotom/pokedex/entrada/${dex}/${form}`} className={`${card} ${linkCard}`}>
      {body}
    </Link>
  )
}
