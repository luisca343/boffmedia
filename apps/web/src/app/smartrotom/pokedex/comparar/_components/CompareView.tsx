"use client"
import { useCallback, useEffect, useId, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { BattleStats, Pokemon } from "@/types/Pokemon"
import { DexCombobox } from "../../_components/DexCombobox"
import { PokemonSprite } from "../../_components/PokemonSprite"
import { ScreenShell } from "../../_components/ScreenShell"
import { ScreenMessage } from "../../_components/ScreenState"
import { VoiceLine } from "../../_components/VoiceLine"
import { ArrowRightIcon } from "@boffmedia/ui"
import { Button, TypeChips } from "../../_components/ui"
import { knowledgeLevel, reveals, type Knowledge } from "../../_utils/knowledge"
import { usePkCompact } from "../../entrada/[[...params]]/_components/VariantTray"
import { useCatalogue } from "../../_hooks/useCatalogue"
import { entryLabel } from "../../_utils/entryNames"
import { answerFor, formatMultiplier } from "../../tipos/_utils/effectiveness"
import { compareHref, formIndexOf, parseSlot, slotParam, statRows, swapHref, type SlotParse, type StatKey } from "../_utils/compare"

const STAT_LABELS: Record<StatKey, string> = {
  hp: "stat_hp",
  attack: "stat_attack",
  defense: "stat_defense",
  specialAttack: "stat_specialattack",
  specialDefense: "stat_specialdefense",
  speed: "stat_speed",
}
// The same fixed 0-255 scale as the entry's stat table, so a bar means the same thing here.
const SCALE = 255
const SIDES = ["A", "B"] as const
// One fixed colour per side: the legend is the swatch in each column header, and the bars carry it.
const SIDE_BAR = { A: "bg-pk-primary-400", B: "bg-pk-secondary-300" } as const

type Slot =
  | { state: "empty" }
  | { state: "loading" }
  | { state: "missing" }
  | { state: "ready"; pokemon: Pokemon; form: string; formIndex: number }

/** One side of the comparison: read from the URL, then from the existing species answer (`getPokemonByDex`). */
function useSlot(parsed: SlotParse): Slot {
  const dex = parsed.kind === "ok" ? parsed.dex : 0
  const cached = usePokemonStore((s) => (dex ? s.pokemonByDex[dex] : undefined))
  const fetchOne = usePokemonStore((s) => s.getPokemonByDex)
  const [settled, setSettled] = useState<number | null>(null)

  useEffect(() => {
    if (!dex || cached) return
    let live = true
    void fetchOne(dex).finally(() => {
      if (live) setSettled(dex)
    })
    return () => {
      live = false
    }
  }, [dex, cached, fetchOne])

  if (parsed.kind === "empty") return { state: "empty" }
  if (parsed.kind === "bad") return { state: "missing" }
  if (cached?.forms?.length) {
    const formIndex = formIndexOf(cached.forms, parsed.form)
    // A form the species does not have is not replaced by another one: nothing wrong is shown.
    return formIndex < 0 ? { state: "missing" } : { state: "ready", pokemon: cached, form: parsed.form, formIndex }
  }
  return settled === dex ? { state: "missing" } : { state: "loading" }
}

const statsOf = (slot: Slot): BattleStats | undefined => {
  if (slot.state !== "ready") return undefined
  const form = slot.pokemon.forms[slot.formIndex]
  return (form?.battleStats ?? slot.pokemon.forms[0]?.battleStats) as BattleStats | undefined
}

const typesOf = (slot: Slot): string[] => {
  if (slot.state !== "ready") return []
  const form = slot.pokemon.forms[slot.formIndex]
  return ((form?.types ?? slot.pokemon.forms[0]?.types ?? []) as (string | null | undefined)[]).filter((x): x is string => Boolean(x)).map((x) => x.toLowerCase())
}

/**
 * Comparar: two Pokémon or two forms side by side at /comparar?a={dex}&b={dex}. A side is `6` or
 * `6:mega-x`. Art, types and weaknesses per side, then the base stats as paired bars with their
 * numbers. A side that is missing offers a chooser; one that does not exist says so in one line and
 * shows no other Pokémon in its place.
 */
export function CompareView() {
  const t = useTranslations("pokedex")
  const router = useRouter()
  const params = useSearchParams()
  const rawA = params?.get("a") ?? null
  const rawB = params?.get("b") ?? null
  const a = useSlot(parseSlot(rawA))
  const b = useSlot(parseSlot(rawB))
  const titleId = useId()
  const both = a.state === "ready" && b.state === "ready"
  const anySide = rawA !== null || rawB !== null

  const choose = useCallback(
    (side: 0 | 1, param: string) => {
      const next: [string | null, string | null] = [rawA, rawB]
      next[side] = param
      router.replace(compareHref(next[0], next[1]))
    },
    [rawA, rawB, router],
  )

  const rows = useMemo(() => statRows(statsOf(a), statsOf(b)), [a, b])
  const { getPokemonStatus } = usePokedexData()
  // What the player's Pokédex knows of each side (D18): the same rule as its entry.
  const levelOf = (slot: Slot): Knowledge => (slot.state !== "ready" ? "unseen" : knowledgeLevel(getPokemonStatus(slot.pokemon.dex, slot.form)))
  // An unseen Pokémon is never named, here as on its entry.
  const nameOf = (slot: Slot) => (slot.state !== "ready" ? "" : reveals(levelOf(slot), "name") ? entryLabel(t, slot.pokemon.name, slot.form) : "???")
  const levelA = levelOf(a)
  const levelB = levelOf(b)

  return (
    <ScreenShell>
      <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-5 pk-compact:gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-pk-ln-1 pb-3 pk-compact:pb-2">
          <h1 id={titleId} className="m-0 font-pc-display text-[1.625rem] font-bold leading-tight text-pk-tx-1 pk-compact:text-[1.25rem]">
            {t("comparar.title")}
          </h1>
          {anySide && (
            <Button variant="neutral" size="sm" href={swapHref(rawA, rawB)} className="ml-auto">
              {t("comparar.swap")}
            </Button>
          )}
        </div>

        {/* With nothing chosen the voice line and the two choosers share one row (they wrap under each other when narrow), so the screen is not a title and two stretched fields. */}
        <div className={anySide ? "contents" : "flex min-w-0 flex-wrap items-start gap-x-8 gap-y-3"}>
          {!anySide && (
            <div className="min-w-[14rem] flex-1 basis-[14rem] pt-1">
              <VoiceLine role="status">{t("comparar.empty")}</VoiceLine>
            </div>
          )}
          <div className={`grid min-w-0 grid-cols-2 gap-x-6 gap-y-4 ${anySide ? "" : "flex-[3_1_28rem]"}`}>
            {([a, b] as const).map((slot, i) => (
              // Keyed by what it shows, so a swap remounts the column instead of re-rendering the type glyphs in place.
              <Column key={slot.state === "ready" ? `${SIDES[i]}:${slot.pokemon.dex}:${slot.form}` : SIDES[i]} side={SIDES[i]} slot={slot} onChoose={(param) => choose(i as 0 | 1, param)} />
            ))}
          </div>
        </div>

        {both && <StatsPaired rows={rows} nameA={nameOf(a)} nameB={nameOf(b)} showA={reveals(levelA, "stats")} showB={reveals(levelB, "stats")} />}

        {(a.state === "ready" || b.state === "ready") && (
          <div className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-4">
            {([a, b] as const).map((slot, i) => (slot.state === "ready" ? <Weaknesses key={`${SIDES[i]}:${slot.pokemon.dex}:${slot.form}`} weak={answerFor(typesOf(slot)).weak} level={levelOf(slot)} /> : <div key={SIDES[i]} />))}
          </div>
        )}
      </section>
    </ScreenShell>
  )
}

/** The picker of an empty or missing side: every species and form of the catalogue, by name or number. */
function Chooser({ side, onChoose }: { side: string; onChoose: (param: string) => void }) {
  const t = useTranslations("pokedex")
  const catalogue = useCatalogue()
  const { getPokemonStatus } = usePokedexData()
  const options = useMemo(
    () =>
      catalogue.flatMap((p) =>
        (p.forms?.length ? p.forms : [{ name: "base" }]).map((f) => {
          const form = !f.name || f.name.toLowerCase() === "base" ? "base" : f.name.toLowerCase()
          return { key: slotParam(p.dex, form), dex: p.dex, form, title: entryLabel(t, p.name, form) }
        }),
      ),
    [catalogue, t],
  )
  const search = useCallback(
    (query: string) => {
      const q = query.toLowerCase()
      // The same rule as the columns: an unseen Pokémon shows its number and «???», and its name does not match.
      const hits: typeof options = []
      for (const o of options) {
        const unseen = !reveals(knowledgeLevel(getPokemonStatus(o.dex, o.form)), "name")
        if (unseen ? q === "???" || String(o.dex) === q.replace(/^#?0*/, "") : o.title.toLowerCase().includes(q) || String(o.dex) === q.replace(/^#?0*/, "")) hits.push(unseen ? { ...o, title: "???" } : o)
        if (hits.length === 8) break
      }
      return hits
    },
    [options, getPokemonStatus],
  )
  return (
    <div className="relative min-w-0">
      <DexCombobox
        label={t("comparar.pickLabel", { side })}
        placeholder={t("comparar.pickPlaceholder")}
        size="md"
        search={search}
        getKey={(o) => o.key}
        renderOption={(o) => (
          <>
            <span className="w-12 flex-none font-pk-mono text-[12px] tabular-nums text-pk-tx-3">{String(o.dex).padStart(4, "0")}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-pk-tx-1">{o.title}</span>
          </>
        )}
        onSelect={(o) => onChoose(o.key)}
        status={catalogue.length ? "ready" : "loading"}
        loadingText={t("comparar.pickLoading")}
        emptyText={t("comparar.pickEmpty")}
        errorText={t("comparar.pickError")}
        retryLabel={t("dexlist_retry")}
        minChars={1}
        listClassName="absolute left-0 right-0 z-10 mt-1 rounded-lg border border-pk-ln-2 bg-pk-gr-1 p-1"
        listMaxHeight="14rem"
      />
    </div>
  )
}

function Column({ side, slot, onChoose }: { side: string; slot: Slot; onChoose: (param: string) => void }) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const compact = usePkCompact()

  if (slot.state === "empty") {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <SideTag side={side} />
        <Chooser side={side} onChoose={onChoose} />
      </div>
    )
  }
  if (slot.state === "loading") {
    return (
      <div className="flex min-w-0 flex-col gap-3" aria-busy="true">
        <SideTag side={side} />
        <i className="pk-sk block h-32 w-32" />
        <i className="pk-sk block h-6 w-48 max-w-full" />
      </div>
    )
  }
  if (slot.state === "missing") {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <SideTag side={side} />
        <ScreenMessage title={t("comparar.missing")} hint={t("comparar.missingHint")} />
        <Chooser side={side} onChoose={onChoose} />
      </div>
    )
  }

  const { pokemon, form, formIndex } = slot
  const status = getPokemonStatus(pokemon.dex, form)
  const level = knowledgeLevel(status)
  const visible = reveals(level, "name")
  const name = visible ? entryLabel(t, pokemon.name, form) : "???"
  const types = typesOf(slot)
  const art = compact ? 56 : 128
  return (
    <div className="flex min-w-0 flex-col gap-3 pk-compact:gap-1.5">
      <div className="flex min-w-0 items-center gap-4 pk-compact:gap-3">
        <PokemonSprite id={pokemon.dex} form={form} palette="none" width={art} height={art} pixelated hide showStatus={false} />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pk-compact:gap-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <SideTag side={side} />
            <span className="font-pk-mono text-[12px] tabular-nums text-pk-tx-3">{String(pokemon.dex).padStart(4, "0")}</span>
            <Link href={`/smartrotom/pokedex/entrada/${pokemon.dex}/${formIndex + 1}`} className="ml-auto inline-flex h-8 flex-none items-center gap-1 text-[0.8125rem] font-medium text-pk-primary-300 hover:underline hover:underline-offset-4">
              {t("registro_view")}
              <ArrowRightIcon className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          <h2 className="m-0 truncate font-pc-display text-[1.375rem] font-bold leading-tight text-pk-tx-1 pk-compact:text-[1.125rem]" title={name}>
            {name}
          </h2>
          <div className="flex h-7 items-center">{visible && <TypeChips types={types} size={compact ? "sm" : "md"} />}</div>
        </div>
      </div>
    </div>
  )
}

function SideTag({ side }: { side: string }) {
  return <span className="flex h-6 w-6 flex-none items-center justify-center rounded-[5px] border border-pk-ln-3 font-pk-mono text-[12px] font-semibold text-pk-tx-2">{side}</span>
}

function Weaknesses({ weak, level }: { weak: { m: number; types: string[] }[]; level: Knowledge }) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h3 className="m-0 text-[0.8125rem] font-semibold text-pk-tx-2">{t("comparar.weak")}</h3>
      {!reveals(level, "effectiveness") ? (
        <p className="m-0 text-[13px] text-pk-tx-3">{t("knowledge.lockedUnseen")}</p>
      ) : weak.length === 0 ? (
        <p className="m-0 text-[13px] text-pk-tx-2">{t("comparar.noWeak")}</p>
      ) : (
        weak.map((group) => (
          <div key={group.m} className="flex flex-wrap items-center gap-1.5">
            <span className="w-9 flex-none font-pk-mono text-[13px] font-semibold tabular-nums text-pk-tx-1">{formatMultiplier(group.m, locale)}</span>
            <TypeChips types={group.types} size="sm" />
          </div>
        ))
      )}
    </section>
  )
}

function StatsPaired({ rows, nameA, nameB, showA, showB }: { rows: ReturnType<typeof statRows>; nameA: string; nameB: string; showA: boolean; showB: boolean }) {
  const t = useTranslations("pokedex")
  if (rows.length === 0) return <p className="m-0 text-[13px] text-pk-tx-2">{t("stats_not_available")}</p>
  return (
    <div className="flex min-w-0 flex-col gap-1">
    <table className="w-full min-w-0 border-collapse">
      <caption className="mb-2 text-left text-[0.8125rem] font-semibold text-pk-tx-2 pk-compact:sr-only">{t("comparar.stats")}</caption>
      <thead>
        <tr className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-6 border-b border-pk-ln-1 pb-2 pk-compact:pb-1 sm:grid-cols-[6rem_minmax(0,1fr)_minmax(0,1fr)]">
          <th scope="col" className="text-left text-[12px] font-normal text-pk-tx-3">
            {t("stats_stat")}
          </th>
          <th scope="col" className="min-w-0 text-left text-[12px] font-semibold text-pk-tx-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden="true" className={`h-2.5 w-4 flex-none rounded-full ${SIDE_BAR.A}`} />
              <span className="truncate">{nameA}</span>
            </span>
          </th>
          <th scope="col" className="min-w-0 text-left text-[12px] font-semibold text-pk-tx-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden="true" className={`h-2.5 w-4 flex-none rounded-full ${SIDE_BAR.B}`} />
              <span className="truncate">{nameB}</span>
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-6 border-b border-pk-ln-1 py-2 pk-compact:py-0 pk-compact:min-h-6 last:border-0 sm:grid-cols-[6rem_minmax(0,1fr)_minmax(0,1fr)]">
            <th scope="row" className="text-left text-[0.8125rem] font-medium text-pk-tx-2">
              {row.key === "total" ? t("stats_total") : t(STAT_LABELS[row.key])}
            </th>
            <Cell side="A" value={row.a} other={showA && showB ? row.b : 0} win={row.side === "a" && showA && showB} name={nameA} total={row.key === "total"} shown={showA} compared={showA && showB} />
            <Cell side="B" value={row.b} other={showA && showB ? row.a : 0} win={row.side === "b" && showA && showB} name={nameB} total={row.key === "total"} shown={showB} compared={showA && showB} />
          </tr>
        ))}
      </tbody>
    </table>
    {!(showA && showB) && <p className="m-0 text-[12px] text-pk-tx-3">{t("knowledge.lockedSeen")}</p>}
    </div>
  )
}

/** One side of a stat: the number, the bar and, on the larger side, how much larger. Never colour alone. */
function Cell({ side, value, other, win, name, total, shown, compared }: { side: "A" | "B"; value: number; other: number; win: boolean; name: string; total: boolean; shown: boolean; compared: boolean }) {
  const t = useTranslations("pokedex")
  const max = total ? Math.max(value, other, 1) : SCALE
  // A side whose stats are not known yet shows a dash, never a number or a bar (D18).
  if (!shown) {
    return (
      <td className="flex min-w-0 items-center gap-2 text-[0.9375rem] text-pk-tx-3">
        <span className="w-9 flex-none text-right">
          <span aria-hidden="true">—</span>
          <span className="sr-only">{name}: {t("noData")}</span>
        </span>
      </td>
    )
  }
  return (
    <td className="flex min-w-0 items-center gap-2">
      <span className={`w-9 flex-none text-right font-pk-mono text-[0.9375rem] tabular-nums ${win ? "font-bold text-pk-tx-1" : "font-medium text-pk-tx-2"}`}>
        <span className="sr-only">{name}: </span>
        {value}
      </span>
      <span aria-hidden="true" className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
        <span className={`absolute inset-y-0 left-0 rounded-full ${SIDE_BAR[side]}`} style={{ width: `${Math.min((value / max) * 100, 100)}%` }} />
      </span>
      <span className={`w-10 flex-none font-pk-mono text-[12px] tabular-nums ${win ? "text-pk-tx-1" : "text-pk-tx-3"}`}>
        {!compared ? "" : win ? t("comparar.more", { n: value - other }) : value < other ? t("comparar.less", { n: other - value }) : t("comparar.tie")}
      </span>
    </td>
  )
}
