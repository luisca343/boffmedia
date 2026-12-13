"use client"

// PAPER. Three leaves: the summary (points, medals, categories), the highlights (rarest and
// latest) and the register (every logro as a ruled row; the ficha is the facing leaf).

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { Logro, LogroTier } from "../../_types"
import { docDate } from "../../_utils/dates"
import { badgeArt, sealInk } from "../../_utils/medals"
import { rarityInfo } from "../../_utils/tiers"
import { selectedId, type BookApi, type ChapterProps } from "../Leaf"
import { Bar, Medal, WaxSeal } from "../ui"
import { LeafHead } from "./Indice"

/**
 * The category inks, spelled out. The categories themselves are derived from the real
 * `category` column; only the ink is a literal map, because `bg-${category}` compiles to nothing.
 * (The seed's own «Combaates» misspelling is kept so fixing it cannot grey the bar out.)
 */
const CAT_INK: Record<string, string> = {
  Gimnasios: "bg-ps-olive",
  Ligas: "bg-ps-gild-lo",
  "Frente Batalla": "bg-ps-oxblood",
  Combaates: "bg-ps-info",
  Combates: "bg-ps-info",
  Combate: "bg-ps-info",
  Exploración: "bg-ps-teal",
  Colección: "bg-ps-plum",
  Veteranía: "bg-ps-olive",
  Comunidad: "bg-ps-info",
}
const CAT_FALLBACK = "bg-ps-gild-lo"

/** Logros only reach platino; the season ladder is what carries on to maestro. */
const TIERS = ["bronce", "plata", "oro", "platino"] as LogroTier[]

/** Literal keys for the four metals. */
const TIER_KEY = {
  bronce: "tiers.bronce",
  plata: "tiers.plata",
  oro: "tiers.oro",
  platino: "tiers.platino",
  diamante: "tiers.diamante",
  maestro: "tiers.maestro",
} as const

function logrosOf(book: BookApi): Logro[] {
  return [...book.logros.values()]
}

function sealedAt(l: Logro): number {
  const time = l.completedAt ? new Date(l.completedAt).getTime() : 0
  return Number.isFinite(time) ? time : 0
}

// ── Resumen ──────────────────────────────────────────────────────────────────

export function Resumen({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const format = useFormatter()
  const all = logrosOf(book)
  const own = all.filter((l) => !!l.completed)
  const points = own.reduce((sum, l) => sum + l.points, 0)
  const possible = all.reduce((sum, l) => sum + l.points, 0)

  const categories: string[] = []
  for (const l of all) if (l.category && !categories.includes(l.category)) categories.push(l.category)

  return (
    <>
      <LeafHead>{t("logros.heading")}</LeafHead>

      <p className="ps-num font-ps text-[2.5rem] font-semibold leading-none tracking-[-.02em] group-data-[mode=compact]/book:text-[1.875rem]">
        {format.number(points)}
      </p>
      <p className="mt-1 text-[0.75rem] leading-[1.4] text-ps-ink-soft">
        {t("logros.pointsLine", { possible: format.number(possible), done: own.length, total: all.length })}
      </p>

      <ul className="ps-rule-t mt-3 grid grid-cols-4 group-data-[mode=compact]/book:mt-2">
        {TIERS.map((tier) => {
          const ofTier = all.filter((l) => l.tier === tier)
          const done = ofTier.filter((l) => !!l.completed).length
          return (
            <li key={tier} className="grid justify-items-center gap-0.5 py-2.5 text-center group-data-[mode=compact]/book:py-1.5">
              <Medal tier={tier} size={30} />
              <span className="text-xs text-ps-ink-soft group-data-[mode=compact]/book:hidden">{t(TIER_KEY[tier])}</span>
              <b className="ps-num font-ps text-[0.9375rem] font-semibold">
                {done}/{ofTier.length}
              </b>
            </li>
          )
        })}
      </ul>

      <h3 className="mb-1.5 mt-3.5 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[0.9375rem] group-data-[mode=compact]/book:mt-2 group-data-[mode=compact]/book:text-[0.8125rem]">
        {t("logros.byCategory")}
      </h3>
      <ul className="min-h-0 flex-1">
        {categories.map((category) => {
          const ofCategory = all.filter((l) => l.category === category)
          const done = ofCategory.filter((l) => !!l.completed).length
          const first = ofCategory.find((l) => !l.completed) ?? ofCategory[0]
          return (
            <li key={category}>
              <button
                type="button"
                onClick={() => book.go.ficha(first.id, "logros")}
                className="grid w-full gap-1 rounded-md px-1.5 py-[7px] text-left hover:bg-white/50 group-data-[mode=compact]/book:py-[3px]"
              >
                <span className="flex items-baseline justify-between gap-2 text-[0.8125rem]">
                  <span className="font-semibold">{category}</span>
                  <span className="ps-num font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft">
                    {done}/{ofCategory.length}
                  </span>
                </span>
                <Bar
                  value={done}
                  max={ofCategory.length}
                  thin
                  fill={CAT_INK[category] ?? CAT_FALLBACK}
                  label={category}
                />
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

// ── Destacados ───────────────────────────────────────────────────────────────

/**
 * The highlights. `visitor` is the Índice's right leaf in someone else's book: same leaf, third-person
 * heading and empty line.
 */
export function Destacados({ book, visitor = false }: ChapterProps & { visitor?: boolean }) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const format = useFormatter()
  const own = logrosOf(book).filter((l) => !!l.completed)
  const compact = book.layout.mode === "compact"

  const rarest = own.slice().sort((a, b) => a.rarity - b.rarity)[0]
  const latest = own
    .slice()
    .sort((a, b) => sealedAt(b) - sealedAt(a))
    .slice(0, compact ? 3 : 5)

  return (
    <>
      <LeafHead>{visitor ? t("visitor.destacados") : t("logros.highlights")}</LeafHead>

      {own.length === 0 ? (
        <p className="text-[0.8125rem] text-ps-ink-soft">{visitor ? t("visitor.destacadosNone") : t("logros.noneYet")}</p>
      ) : (
        <>
          {rarest && (
            <>
              <h3 className="mb-1.5 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[0.9375rem]">{t("logros.rarest")}</h3>
              <button
                type="button"
                onClick={() => book.go.ficha(rarest.id, "logros")}
                className="flex w-full items-center gap-3 rounded-md px-1.5 py-2 text-left hover:bg-white/50"
              >
                {rarest.icon ? (
                  <WaxSeal src={badgeArt(rarest.icon)} alt="" earned size={compact ? 40 : 52} tint={sealInk(rarest.id)} />
                ) : (
                  <Medal tier={rarest.tier} size={compact ? 36 : 46} />
                )}
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="font-ps-ceremony text-base leading-[1.15]">{rarest.name}</span>
                  <span className={cn("text-[0.71875rem] font-semibold", rarityInfo(rarest.rarity, t).className)}>
                    {t("logros.rarityLine", {
                      label: rarityInfo(rarest.rarity, t).label,
                      pct: format.number(rarest.rarity, { maximumFractionDigits: 1 }),
                    })}
                  </span>
                  <span className="line-clamp-2 text-[0.71875rem] leading-[1.35] text-ps-ink-soft group-data-[mode=compact]/book:hidden">
                    {rarest.description}
                  </span>
                </span>
                <b className="ps-num flex-none font-ps text-[0.8125rem] font-semibold text-ps-gild-ink">
                  {t("ficha.points", { n: rarest.points })}
                </b>
              </button>
            </>
          )}

          <h3 className="mb-1 mt-3.5 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[0.9375rem] group-data-[mode=compact]/book:mt-2">
            {t("logros.latest")}
          </h3>
          <ul className="min-h-0 flex-1">
            {latest.map((l) => (
              <li key={l.id} className="ps-rule-b">
                <button
                  type="button"
                  onClick={() => book.go.ficha(l.id, "logros")}
                  className="flex w-full items-center gap-2.5 px-1.5 py-[7px] text-left hover:bg-white/50 group-data-[mode=compact]/book:py-1"
                >
                  <Medal tier={l.tier} size={26} />
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold">{l.name}</span>
                  <span className="ps-num flex-none font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft">
                    {docDate(l.completedAt, locale)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

// ── Lista ────────────────────────────────────────────────────────────────────

export function Lista({ leaf, book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const format = useFormatter()
  const selected = book.phone ? null : selectedId(book, "logros", leaf)
  const rows = (leaf.ids ?? []).map((id) => book.logros.get(id)).filter((l): l is Logro => !!l)

  return (
    <>
      <LeafHead>{t("logros.register")}</LeafHead>
      <ul className="min-h-0 flex-1">
        {rows.map((l, i) => {
          const isSelected = l.id === selected
          const newCategory = i === 0 || rows[i - 1].category !== l.category
          const done = !!l.completed
          return (
            <li key={l.id}>
              {newCategory && (
                <h3 className="mb-0.5 mt-2 border-b border-ps-ink/22 pb-0.5 font-ps-ceremony text-[0.8125rem] text-ps-ink-soft first:mt-0">
                  {l.category}
                </h3>
              )}
              <button
                type="button"
                aria-current={isSelected ? "true" : "false"}
                onClick={() => book.select.ficha("logros", l.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 px-1.5 py-[7px] text-left text-ps-ink hover:bg-white/50 group-data-[mode=compact]/book:py-[3px]",
                  isSelected && "bg-white/80 shadow-[inset_3px_0_0_rgb(var(--ps-chapter))] hover:bg-white/80",
                )}
              >
                <Medal tier={l.tier} locked={!done} size={28} />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="truncate text-[0.8125rem] font-semibold leading-[1.15]">{l.name}</span>
                  {done ? (
                    <span className="ps-num font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft">
                      {t("logros.sealedOn", { date: docDate(l.completedAt, locale) })}
                    </span>
                  ) : l.target > 1 ? (
                    <span className="flex items-center gap-2">
                      <Bar value={l.progress} max={l.target} thin className="w-16" label={l.name} />
                      <span className="ps-num font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft">
                        {format.number(l.progress)}/{format.number(l.target)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-[0.71875rem] text-ps-ink-faint">{t("sellos.unsealed")}</span>
                  )}
                </span>
                <b className="ps-num flex-none font-ps text-xs font-semibold text-ps-gild-ink">
                  {t("ficha.points", { n: l.points })}
                </b>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
