"use client"
import Link from "next/link"
import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoffSession } from "@/services/useBoffSession"
import type { Pokemon } from "@/types/Pokemon"
import { PokedexStatus } from "../../dexUtils"
import { PokemonSprite } from "../../_components/PokemonSprite"
import { useCatalogue, formTypes } from "../../_hooks/useCatalogue"
import { collectibleForms } from "../../_hooks/useDexBreakdown"
import { entryLabel } from "../../_utils/entryNames"
import { TYPE_COLORS, TYPE_LABEL_KEYS } from "../../_utils/typeColors"
import { TypeGlyph } from "../../_components/ui"
import { FOCUS } from "./TypePicker"

const INDEX = "/smartrotom/pokedex/entrada"
const FIRST = 18

/**
 * Every collectible species and form with exactly this typing (order ignored), so the analysis
 * above has faces. Signed in, entries not yet seen stay silhouettes named "???", as in the index.
 */
export function TypingPokemon({ types }: { types: string[] }) {
  const t = useTranslations("pokedex")
  const catalogue = useCatalogue()
  const { getPokemonStatus } = usePokedexData()
  const uuid = useRotomUuid()
  const { status: authStatus } = useBoffSession()
  const signedOut = authStatus === "unauthenticated" || (authStatus === "authenticated" && !uuid)
  const [all, setAll] = useState(false)
  const typing = types.map((tp) => t(TYPE_LABEL_KEYS[tp])).join(" / ")

  const matches = useMemo(() => {
    const out: { p: Pokemon; form: string }[] = []
    for (const p of catalogue) {
      if (((p.forms?.[0]?.tags ?? []) as string[]).includes("undexable")) continue
      for (const form of collectibleForms(p)) {
        const own = formTypes(p, form)
        if (own.length === types.length && types.every((tp) => own.includes(tp))) out.push({ p, form })
      }
    }
    return out.sort((a, b) => a.p.dex - b.p.dex)
  }, [catalogue, types])

  const shown = all ? matches : matches.slice(0, FIRST)

  return (
    <section aria-labelledby="tipos-mons" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="tipos-mons" className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 font-pk-display text-[1.0625rem] font-bold tracking-tight text-pk-surface-50">
          {t.rich(types.length === 1 ? "tipos.pokemonTitlePure" : "tipos.pokemonTitle", { types: () => <TypingName types={types} /> })}
          {catalogue.length > 0 && <span className="font-pk text-[0.8125rem] font-normal tabular-nums text-pk-surface-400">{matches.length}</span>}
        </h2>
        {types.length === 1 && (
          <Link href={`${INDEX}?type=${types[0]}`} className={`rounded text-[0.8125rem] font-medium text-pk-primary-300 hover:text-pk-primary-200 ${FOCUS}`}>
            {t("tipos.inIndex", { type: typing })} →
          </Link>
        )}
      </div>
      {catalogue.length === 0 ? (
        <div aria-hidden="true" className="h-28 animate-pulse rounded-xl bg-white/[0.02]" />
      ) : matches.length === 0 ? (
        <p className="m-0 rounded-xl bg-white/[0.02] px-4 py-6 text-[0.875rem] text-pk-surface-400">{t("tipos.pokemonNone")}</p>
      ) : (
        <>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5 p-0">
            {shown.map(({ p, form }) => {
              const hidden = !signedOut && getPokemonStatus(p.dex, form) === PokedexStatus.UNSEEN
              return (
                <li key={`${p.dex}:${form}`}>
                  <Link
                    href={`${INDEX}/${p.dex}${form === "base" ? "" : `/${encodeURIComponent(form)}`}`}
                    className={`group flex h-full flex-col items-center rounded-lg bg-white/[0.025] px-2 pb-2.5 pt-1.5 transition-colors hover:bg-white/[0.06] ${FOCUS}`}
                  >
                    <span className="self-start font-pk-mono text-[0.625rem] tabular-nums text-pk-surface-500">#{String(p.dex).padStart(4, "0")}</span>
                    <PokemonSprite id={p.dex} form={form} palette="none" width={64} height={64} forceBlack={hidden} />
                    <span className={`mt-1 w-full truncate text-center text-[0.8125rem] font-medium ${hidden ? "text-pk-surface-500" : "text-pk-surface-50"}`}>
                      {hidden ? "???" : entryLabel(t, p.name, form)}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {matches.length > FIRST && (
            <button type="button" onClick={() => setAll((v) => !v)} className={`self-start rounded-md px-3 py-1.5 text-[0.8125rem] font-medium text-pk-surface-200 ring-1 ring-inset ring-white/10 hover:bg-white/[0.05] ${FOCUS}`}>
              {all ? t("tipos.showLess") : t("tipos.showAll", { count: matches.length })}
            </button>
          )}
        </>
      )}
    </section>
  )
}

/**
 * The typing in the heading: each type's glyph on its colour, its name tinted toward white so the
 * darker types (Siniestro, Fantasma) still read on the near-black page.
 */
function TypingName({ types }: { types: string[] }) {
  const t = useTranslations("pokedex")
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
      {types.map((tp, i) => (
        <span key={tp} className="inline-flex items-center gap-1.5">
          {i > 0 && <span aria-hidden="true" className="mr-0.5 text-pk-surface-500">/</span>}
          <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full text-white" style={{ background: TYPE_COLORS[tp] }}>
            <TypeGlyph type={tp} size={13} />
          </span>
          <span style={{ color: `color-mix(in oklab, ${TYPE_COLORS[tp]} 48%, #fff)` }}>{t(TYPE_LABEL_KEYS[tp])}</span>
        </span>
      ))}
    </span>
  )
}
