"use client"

// PAPER. The holder page: photo, name and class, the figures from the game, how the trainer
// moves, the class ladder and the machine-readable strip. The class thresholds come from the
// API's `classLadder`; nothing here knows a number.

import { useFormatter, useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { Passport } from "../../_types"
import { classFor, classProgress } from "../../_utils/ladder"
import { isEarned } from "../../_utils/medals"
import { mrz } from "../../_utils/mrz"
import { deaths, distanceKm, perMovement, playtime, totalKills } from "../../_utils/stats"
import type { BookApi, ChapterProps } from "../Leaf"
import { PassportPhoto } from "../PassportPhoto"
import { Bar, Button, Icon, Mrz, Skeleton } from "../ui"
import { classLabel, LeafHead, nextClassOf, profileClass } from "./Indice"

/** Gym medals earned, or `null` while the achievements are not known (a failed read is not a zero). */
export function medalsEarned(book: BookApi): number | null {
  if (!book.data.achievements.data) return null
  return book.circuits.flatMap((c) => c.badges).filter(isEarned).length
}

/** The two machine-readable lines, or `null` when a field they print is not known. */
export function mrzLines(book: BookApi, profile: Passport): string[] | null {
  const medals = medalsEarned(book)
  return medals === null ? null : mrz(profile, profile.completionPct ?? 0, medals)
}

const SEC =
  "mb-1.5 mt-3 flex items-baseline justify-between gap-2 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[0.9375rem] " +
  "group-data-[mode=narrow]/book:mt-2.5 group-data-[mode=compact]/book:hidden"

function Figure({ label, short, sub, value }: { label: string; short: string; sub?: string; value: ReactNode }) {
  return (
    <div
      className={cn(
        "border-b border-ps-ink/22 py-2 odd:border-r odd:pr-3 even:pl-3",
        "group-data-[mode=narrow]/book:py-1.5",
        "group-data-[mode=compact]/book:flex group-data-[mode=compact]/book:items-baseline group-data-[mode=compact]/book:justify-between group-data-[mode=compact]/book:gap-2 group-data-[mode=compact]/book:px-2 group-data-[mode=compact]/book:py-1",
      )}
    >
      <dt className="font-ps-mono text-[0.71875rem] font-medium text-ps-ink-faint">
        <span className="group-data-[mode=compact]/book:hidden">{label}</span>
        <span className="hidden group-data-[mode=compact]/book:inline">{short}</span>
        {sub && <span className="group-data-[mode=compact]/book:hidden"> · {sub}</span>}
      </dt>
      <dd className="ps-num font-ps text-xl font-semibold leading-[1.15] tracking-[-.01em] text-ps-ink group-data-[mode=compact]/book:whitespace-nowrap group-data-[mode=compact]/book:text-[0.90625rem]">
        {value}
      </dd>
    </div>
  )
}

export function Identidad({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const format = useFormatter()
  const profile = book.data.profile.data
  const stats = book.data.stats

  if (!profile) return null

  const pct = Math.round(profile.completionPct ?? 0)
  const ladder = profile.classLadder ?? []
  const next = nextClassOf(profile)
  const current = classFor(pct, ladder)
  const lines = mrzLines(book, profile)

  const km = (value: number) => t("identidad.km", { value: format.number(value, { maximumFractionDigits: value < 10 ? 1 : 0 }) })

  const figures = (() => {
    if (stats.isError) {
      return (
        <div role="alert" className="mt-3 grid justify-items-start gap-2 border-y border-ps-ink/22 py-3">
          <p className="flex items-center gap-2 font-ps-ceremony text-base">
            <Icon name="alert" className="h-5 w-5 text-ps-chapter-deep" />
            {t("states.error.title")}
          </p>
          <p className="text-[0.75rem] leading-snug text-ps-ink-soft">{t("states.error.body")}</p>
          <Button variant="line" size="sm" onClick={() => book.retry("identidad")}>
            {t("states.retry")}
          </Button>
        </div>
      )
    }
    if (stats.isPending || !stats.data) {
      return (
        <div role="status" aria-busy="true" className="mt-3 grid gap-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )
    }

    const time = playtime(stats.data)
    return (
      <>
        <dl className="mt-3 grid grid-cols-2 border-t border-ps-ink/22 group-data-[mode=narrow]/book:mt-2.5">
          <Figure
            label={t("identidad.figures.playtime")}
            short={t("identidad.figures.playtimeShort")}
            value={t("identidad.playtime", { h: format.number(time.hours), m: time.minutes })}
          />
          <Figure
            label={t("identidad.figures.defeated")}
            short={t("identidad.figures.defeatedShort")}
            value={format.number(totalKills(stats.data))}
          />
          <Figure
            label={t("identidad.figures.falls")}
            short={t("identidad.figures.falls")}
            sub={t("identidad.figures.fallsSub")}
            value={format.number(deaths(stats.data))}
          />
          <Figure
            label={t("identidad.figures.distance")}
            short={t("identidad.figures.distanceShort")}
            value={km(distanceKm(stats.data))}
          />
        </dl>

        <h3 className={SEC}>{t("identidad.movementTitle")}</h3>
        <dl className="grid grid-cols-2 gap-x-[22px] group-data-[mode=compact]/book:mt-2 group-data-[mode=compact]/book:grid-cols-3 group-data-[mode=compact]/book:gap-x-2.5">
          {perMovement(stats.data).map((row) => (
            <div
              key={row.key}
              className="flex justify-between gap-2 border-b border-dotted border-ps-ink/22 py-[3px] text-xs group-data-[mode=compact]/book:flex-col group-data-[mode=compact]/book:gap-0 group-data-[mode=compact]/book:py-0.5 group-data-[mode=compact]/book:text-[0.6875rem]"
            >
              <dt className="text-ps-ink-soft">{t(`identidad.movement.${row.key}`)}</dt>
              <dd className="ps-num font-ps font-semibold">
                {row.unit === "km" ? km(row.value) : format.number(Math.round(row.value))}
              </dd>
            </div>
          ))}
        </dl>
      </>
    )
  })()

  return (
    <>
      <LeafHead>{t("identidad.heading")}</LeafHead>

      <div className="flex items-start gap-4 group-data-[mode=compact]/book:gap-3">
        <div className="w-[106px] flex-none rounded-lg border border-ps-ink/22 bg-white/50 p-1.5 shadow-[inset_0_0_10px_rgba(80,60,30,.12)] group-data-[mode=narrow]/book:w-[90px] group-data-[mode=compact]/book:w-[66px] group-data-[mode=compact]/book:p-1">
          <PassportPhoto uuid={book.uuid ?? profile.uuid} size={92} />
        </div>
        <div className="min-w-0 flex-1 pt-1">
          <p className="font-ps-ceremony text-2xl leading-[1.1] group-data-[mode=compact]/book:text-[1.1875rem]">
            {profile.username}
          </p>
          <p className="mb-3.5 mt-1 font-ps-mono text-[0.71875rem] font-medium text-ps-chapter-deep group-data-[mode=compact]/book:mb-2">
            {t("identidad.classLine", { name: profileClass(t, profile) })}
          </p>
          <Bar
            value={next ? classProgress(pct, ladder) : 100}
            label={t("identidad.classLine", { name: profileClass(t, profile) })}
          />
          <p className="mt-1.5 text-[0.71875rem] leading-[1.4] text-ps-ink-soft">
            {next
              ? t("identidad.toNext", { pct, name: classLabel(t, next.key), at: next.min })
              : t("identidad.topClass", { pct })}
          </p>
        </div>
      </div>

      {figures}

      {ladder.length > 0 && !book.layout.hideLadder && (
        <div className="group-data-[mode=compact]/book:hidden">
          <h3 className={SEC}>
            <span>{t("identidad.ladderTitle")}</span>
            <small className="font-ps-mono text-[0.6875rem] font-medium text-ps-ink-faint">{t("identidad.ladderNote")}</small>
          </h3>
          <ol className="grid grid-cols-5 gap-1">
            {ladder.map((rung) => {
              const act = current?.key === rung.key
              const past = !act && rung.min < pct
              return (
                <li
                  key={rung.key}
                  aria-current={act ? "step" : "false"}
                  className={cn(
                    "grid justify-items-center gap-[3px] px-0.5 py-1 text-center text-[0.71875rem] leading-[1.2]",
                    act ? "rounded-t-md bg-white/60 font-bold text-ps-ink shadow-[inset_0_-2px_0_rgb(var(--ps-chapter))]" : past ? "text-ps-ink-soft" : "text-ps-ink-faint",
                  )}
                >
                  {/* unslop-anything-ignore status-dot */}
                  <i
                    aria-hidden="true"
                    className={cn(
                      "h-3.5 w-3.5 rounded-full border-2",
                      act
                        ? "border-white bg-ps-chapter shadow-[0_0_0_1.5px_rgb(var(--ps-chapter))]"
                        : past
                          ? "border-ps-chapter bg-ps-chapter/55"
                          : "border-ps-ink/30 bg-ps-ink/[.08]",
                    )}
                  />
                  <span>{classLabel(t, rung.key)}</span>
                  <small className="ps-num font-ps-mono text-[0.6875rem] font-medium text-ps-ink-faint">
                    {t("common.percent", { pct: rung.min })}
                  </small>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      {lines && <Mrz lines={lines} className="mb-3 group-data-[mode=compact]/book:mb-2" />}

      {/* The hologram only shows under the lamp. */}
      <span
        aria-hidden="true"
        className={cn(
          "ps-uv-only pointer-events-none absolute left-[112px] top-[182px] z-[2] -rotate-12 mix-blend-multiply",
          "group-data-[mode=narrow]/book:left-24 group-data-[mode=narrow]/book:top-[166px]",
          "group-data-[mode=compact]/book:left-14 group-data-[mode=compact]/book:top-[78px]",
          "group-data-[mode=phone]/book:left-[92px] group-data-[mode=phone]/book:top-40",
        )}
      >
        {/* unslop-anything-ignore tracked-caps-label, slop-gradient */}
        <span className="ps-holo grid h-[66px] w-[66px] place-items-center rounded-full text-center font-ps-mono text-[0.65625rem] font-semibold uppercase leading-[1.2] tracking-[.14em] text-[#1d5d55] opacity-75 group-data-[mode=compact]/book:h-11 group-data-[mode=compact]/book:w-11 group-data-[mode=compact]/book:text-[0px]">
          GOB
          <br />
          TERAS
        </span>
      </span>
    </>
  )
}
