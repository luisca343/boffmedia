"use client"
import Link from "next/link"
import { useMemo, useState, type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { PokemonSprite } from "./PokemonSprite"
import { Button } from "./ui"
import { useCatalogue } from "../_hooks/useCatalogue"
import { speciesLabel } from "../_utils/entryNames"
import { originHref, parseOrigin, type OriginSection } from "../_utils/originLink"
import { ScreenMessage } from "./ScreenState"

// Building blocks shared by the Move and Ability detail panes, so both read the same way:
// heading, divided data strip, lead description, then the Pokémon that have it.

export function DetailHeading({ level, children, badges }: { level: 1 | 2; children: ReactNode; badges?: ReactNode }) {
  const H = level === 1 ? "h1" : "h2"
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.08] pb-3">
      <H className={`m-0 font-pk-display font-bold tracking-tight text-pk-surface-50 ${level === 1 ? "text-[1.75rem]" : "text-[1.25rem]"}`}>
        {children}
      </H>
      {badges && <div className="flex flex-wrap items-center gap-1.5">{badges}</div>}
    </div>
  )
}

export function DataStrip({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="m-0 grid grid-cols-2 border-b border-white/[0.06] sm:grid-cols-4">
      {items.map((it, i) => (
        <div
          key={it.label}
          className={`flex flex-col gap-1 py-3 ${i % 2 === 1 ? "border-l border-white/[0.06] pl-4" : ""} ${
            i > 0 ? "sm:border-l sm:border-white/[0.06] sm:pl-4" : ""
          } ${i > 1 ? "border-t border-white/[0.06] sm:border-t-0" : ""}`}
        >
          <dt className="text-[0.75rem] text-pk-surface-400">{it.label}</dt>
          <dd className="m-0 text-[1.125rem] font-bold tabular-nums text-pk-surface-50">{it.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function LeadText({ children }: { children: ReactNode }) {
  return <p className="m-0 max-w-[62ch] text-[0.9375rem] leading-[1.6] text-pk-surface-100">{children}</p>
}

type Learner = { speciesID: number; form?: string; spriteUrl?: string }

/** Counting rule for moves and abilities: the number is of species; forms count only as the secondary «con formas» figure. */
export function speciesCount(pokemon: Learner[]): number {
  return new Set(pokemon.map((p) => p.speciesID)).size
}

/** The Pokémon that learn a move / carry an ability. Undiscovered ones stay silhouettes. */
export function LearnerGrid({ title, pokemon, initial = 24, action }: { title: string; pokemon: Learner[]; initial?: number; action?: ReactNode }) {
  const t = useTranslations("pokedex")
  const [all, setAll] = useState(false)
  const catalogue = useCatalogue()
  const names = useMemo(() => new Map(catalogue.map((p) => [p.dex, p.name])), [catalogue])
  if (pokemon.length === 0) return null
  // The same number can be two forms (#0110 Weezing and its Galar form): the tile names a non-base form.
  const formTag = (form?: string) => {
    if (!form || form === "base") return ""
    const key = `form_${form}`
    return (t.has(key) && t(key).trim()) || form
  }
  const shown = all ? pokemon : pokemon.slice(0, initial)
  return (
    <section>
      <h3 className="m-0 mb-2 flex items-baseline gap-2 text-[0.8125rem] font-medium text-pk-surface-400">
        {title}
        <span className="tabular-nums text-pk-surface-300">{speciesCount(pokemon)}</span>
        {pokemon.length > speciesCount(pokemon) && <span className="font-normal tabular-nums text-pk-surface-400">· {t("learnersWithForms", { count: pokemon.length })}</span>}
        {action && <span className="ml-auto font-normal">{action}</span>}
      </h3>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] gap-1 p-0">
        {shown.map((p, i) => (
          <li key={`${p.speciesID}-${p.form}-${i}`}>
            <Link
              href={`/smartrotom/pokedex/entrada/${p.speciesID}/${p.form || "base"}`}
              aria-label={`${names.has(p.speciesID) ? speciesLabel(t, names.get(p.speciesID) as string) + " " : ""}#${String(p.speciesID).padStart(4, "0")}${formTag(p.form) ? ` ${formTag(p.form)}` : ""}`}
              className="flex flex-col items-center gap-0.5 rounded-md py-1.5 transition-colors hover:bg-white/[0.05]"
            >
              <PokemonSprite id={p.speciesID} form={p.form || "base"} palette="none" width={44} height={44} hide={true} showStatus={false} url={p.spriteUrl} />
              <span className="font-pk-mono text-[0.75rem] tabular-nums text-pk-surface-300">#{String(p.speciesID).padStart(4, "0")}</span>
              {formTag(p.form) && <span className="max-w-full truncate px-0.5 text-[0.75rem] leading-tight text-pk-surface-300">{formTag(p.form)}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {pokemon.length > initial && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? t("ref_show_less") : t("ref_show_all", { count: pokemon.length })}
        </Button>
      )}
    </section>
  )
}

/**
 * What a move or ability page says when the API answers 404 for the name: it is not a load that failed
 * (retrying cannot help), the name is unknown. The way out is the list.
 */
export function RefUnknown({ kind }: { kind: "move" | "ability" }) {
  const t = useTranslations("pokedex")
  const list = kind === "move" ? "movimientos" : "habilidades"
  return (
    <ScreenMessage
      title={t(kind === "move" ? "ref_unknown_move" : "ref_unknown_ability")}
      hint={t(kind === "move" ? "ref_unknown_move_hint" : "ref_unknown_ability_hint")}
      action={
        <Link href={`/smartrotom/pokedex/${list}`} className="rounded text-[13px] text-pk-tx-1 underline underline-offset-4 hover:text-pk-surface-50">
          {t(`${list}_title`)}
        </Link>
      }
    />
  )
}

/** A move or ability read that failed for any reason other than an unknown name: say so, with a retry. */
export function RefLoadFailed({ retry }: { retry: () => void }) {
  const t = useTranslations("pokedex")
  return (
    <ScreenMessage
      tone="error"
      title={t("ref_load_error")}
      hint={t("ref_load_error_hint")}
      action={
        <Button variant="ghost" size="sm" onClick={retry}>
          {t("dexlist_retry")}
        </Button>
      }
    />
  )
}

export function DetailSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <span className="h-6 w-48 rounded bg-white/[0.06]" />
      <span className="h-14 w-full rounded bg-white/[0.035]" />
      <span className="h-20 w-full rounded bg-white/[0.03]" />
    </div>
  )
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 self-start rounded text-[0.8125rem] text-pk-surface-400 transition-colors hover:text-pk-surface-50"
    >
      <span aria-hidden="true">←</span>
      {label}
    </Link>
  )
}

const SECTION_LABEL: Record<OriginSection, string> = {
  info: "tab_info",
  spawns: "tab_spawns",
  evo: "tab_evolution",
  breeding: "tab_breeding",
  stats: "tab_stats",
  effect: "tab_effectiveness",
  moves: "tab_moves",
  variants: "tab_variants",
}

/**
 * The way back from a move or ability page. Coming from an entry (`?desde=6/base#moves`, validated against
 * the catalogue) it names the species and section, «← Charizard · Movimientos», and returns to that entry
 * and section; with no param, or a malformed one, it is the plain link to the list.
 */
export function OriginBackLink({ fallbackHref, fallbackLabel }: { fallbackHref: string; fallbackLabel: string }) {
  const t = useTranslations("pokedex")
  const params = useSearchParams()
  const catalogue = useCatalogue()
  const origin = parseOrigin(params?.get("desde"), catalogue)
  if (!origin) return <BackLink href={fallbackHref} label={fallbackLabel} />
  return <BackLink href={originHref(origin)} label={`${speciesLabel(t, origin.name)} · ${t(SECTION_LABEL[origin.section])}`} />
}
