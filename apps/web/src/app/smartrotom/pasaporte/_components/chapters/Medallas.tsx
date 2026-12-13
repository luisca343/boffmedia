"use client"

// PAPER. The Sellos leaf: wax seals grouped by circuit (Medallas) or by Ligas / Frente Batalla
// (Competiciones, larger seals). The same component serves both chapters; the leaf says which
// (`leaf.chapter`, `leaf.large`, `leaf.groups`). The ficha of the picked seal is the facing leaf.

import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { docDate } from "../../_utils/dates"
import type { LayoutMode } from "../../_utils/layout"
import { badgeArt, isEarned, isFrente, isLiga, sealInk } from "../../_utils/medals"
import { selectedId, type ChapterProps, type FichaChapter } from "../Leaf"
import { Bar, WaxSeal } from "../ui"
import { LeafHead, shortCircuit } from "./Indice"

/** Seal diameter per layout (the design's `.lacre` widths), normal and large. */
const SEAL: Record<LayoutMode, { normal: number; large: number }> = {
  wide: { normal: 54, large: 68 },
  narrow: { normal: 40, large: 58 },
  compact: { normal: 34, large: 42 },
  phone: { normal: 46, large: 64 },
}

/** «Medalla Sakura» is «Sakura» once the seal sits in a circuit; «Liga de Fukitsu» is «Fukitsu». */
function shortSealName(name: string): string {
  return name.replace(/^(Medalla|Gimnasio)\s+/i, "").replace(/^Liga de\s+/i, "")
}

export function Sellos({ leaf, book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const chapterKey = leaf.chapter as FichaChapter
  const large = !!leaf.large
  const groups = (leaf.groups ?? []).filter((g) => g.ids.length > 0)
  const selected = book.phone ? null : selectedId(book, chapterKey, leaf)
  const size = SEAL[book.layout.mode][large ? "large" : "normal"]

  // The running total heads the first leaf of the chapter: all gyms, or every competition.
  // (Not read off this leaf: a long chapter has several, and the total is the whole chapter's.)
  const wholeGroup = (key: string): string[] =>
    chapterKey === "medallas"
      ? (book.circuits.find((c) => c.name === key)?.badges.map((b) => b.id) ?? [])
      : [...book.achievements.values()].filter(key === "ligas" ? isLiga : isFrente).map((a) => a.id)
  const allIds =
    chapterKey === "medallas"
      ? book.circuits.flatMap((c) => c.badges.map((b) => b.id))
      : [...wholeGroup("ligas"), ...wholeGroup("frente")]
  const totalDone = allIds.filter((id) => {
    const a = book.achievements.get(id)
    return !!a && isEarned(a)
  }).length

  return (
    <>
      <LeafHead>{chapterKey === "medallas" ? t("sellos.medalsHeading") : t("sellos.compHeading")}</LeafHead>

      {leaf.first && (
        <div className="mb-1">
          <p className="flex items-baseline justify-between gap-3 font-ps-ceremony text-[0.9375rem]">
            <span>{t("sellos.sealed")}</span>
            <b className="ps-num font-ps text-[1.0625rem] font-semibold tracking-[-.01em] group-data-[mode=compact]/book:text-[0.90625rem]">
              {t("sellos.total", { done: totalDone, total: allIds.length })}
            </b>
          </p>
          <Bar value={totalDone} max={allIds.length} className="mt-1.5" label={t("sellos.sealed")} />
        </div>
      )}

      <div className="min-h-0 flex-1">
        {groups.map((group) => {
          const whole = wholeGroup(group.key)
          const done = whole.filter((id) => {
            const a = book.achievements.get(id)
            return !!a && isEarned(a)
          }).length
          const name =
            chapterKey === "medallas"
              ? t("sellos.circuit", { name: shortCircuit(group.key) })
              : group.key === "ligas"
                ? t("sellos.ligas")
                : t("sellos.frente")
          const title = group.cont ? t("sellos.cont", { title: name }) : name

          return (
            <section key={group.key}>
              <h3 className="mb-1.5 mt-3.5 flex items-baseline justify-between gap-2 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[0.9375rem] group-data-[mode=compact]/book:mb-1 group-data-[mode=compact]/book:mt-2 group-data-[mode=compact]/book:text-[0.8125rem] group-data-[mode=wide]/book:mt-5">
                <span>{title}</span>
                <small className="ps-num font-ps-mono text-[0.6875rem] font-medium text-ps-ink-faint">
                  {t("sellos.groupCount", { done, total: whole.length })}
                </small>
              </h3>
              <ul
                className={cn(
                  "mt-[9px] grid gap-x-0 gap-y-1 group-data-[mode=compact]/book:mt-[5px]",
                  large
                    ? "grid-cols-3 gap-2 group-data-[mode=compact]/book:gap-0.5"
                    : "grid-cols-8 group-data-[mode=phone]/book:grid-cols-4",
                )}
              >
                {group.ids.map((id) => {
                  const a = book.achievements.get(id)
                  if (!a) return null
                  const logro = book.logros.get(id)
                  const earned = isEarned(a)
                  const pending =
                    logro && logro.target > 1 ? `${logro.progress} / ${logro.target}` : t("sellos.unsealed")
                  const name = shortSealName(a.name)
                  const isSelected = id === selected

                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-label={
                          earned
                            ? t("sellos.ariaDone", { name: a.name, date: docDate(a.completedAt, locale) })
                            : t("sellos.ariaPending", { name: a.name })
                        }
                        aria-current={isSelected ? "true" : "false"}
                        onClick={() => book.select.ficha(chapterKey, id)}
                        className={cn(
                          "flex w-full flex-col items-center gap-[5px] rounded-[9px] px-px pb-[5px] pt-1.5 text-ps-ink-soft hover:bg-white/50 group-data-[mode=compact]/book:gap-[3px] group-data-[mode=compact]/book:pb-[3px] group-data-[mode=compact]/book:pt-1",
                          large && "px-1 py-2.5 group-data-[mode=compact]/book:px-0.5 group-data-[mode=compact]/book:py-[3px]",
                          isSelected && "bg-white/80 text-ps-ink shadow-[inset_0_0_0_1.5px_rgb(var(--ps-chapter-deep))] hover:bg-white/80",
                        )}
                      >
                        <WaxSeal src={badgeArt(a.icon)} alt={a.name} earned={earned} size={size} tint={sealInk(id)} />
                        <span
                          className={cn(
                            "text-center font-semibold leading-[1.1]",
                            large
                              ? "font-ps-ceremony text-[0.9375rem] font-normal text-ps-ink group-data-[mode=compact]/book:text-[0.78125rem]"
                              : "text-[0.71875rem] group-data-[mode=wide]/book:text-xs",
                          )}
                        >
                          {name}
                        </span>
                        {large && (
                          <span className="ps-num font-ps-mono text-[0.6875rem] font-medium text-ps-ink-faint">
                            {earned ? docDate(a.completedAt, locale) : pending}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
