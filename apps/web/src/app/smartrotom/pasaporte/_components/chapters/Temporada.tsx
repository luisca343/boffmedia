"use client"

// PAPER. The season, as two leaves: the season medal with its ladder (left) and the figures
// (right). Everything is derived from the trainer's real battles; a season with no battles is a
// chapter state `Leaf` draws, so a standing is always present here.

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { StandingTier } from "../../_types"
import { docDate } from "../../_utils/dates"
import { LP_PER_WIN, seasonProgress } from "../../_utils/ladder"
import { roman } from "../../_utils/roman"
import { TIER_BG } from "../../_utils/tiers"
import type { ChapterProps } from "../Leaf"
import { Bar, Icon } from "../ui"
import { LeafHead } from "./Indice"

export function TemporadaSello({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const format = useFormatter()
  const data = book.data.season.data
  const info = data?.season
  const standing = data?.standing
  if (!info || !standing) return null

  const ladder = data.ladder ?? []
  const progress = seasonProgress(standing, ladder)
  const target = progress.next ? (standing.nextAt && standing.nextAt > 0 ? standing.nextAt : progress.next.minLp) : 0
  const compact = book.layout.mode === "compact"

  // «Days left» depends on today, so it is only ever printed after the data has loaded on the client.
  const days = info.endsAt ? Math.max(0, Math.ceil((new Date(info.endsAt).getTime() - Date.now()) / 86_400_000)) : null

  return (
    <>
      <LeafHead>{info.name}</LeafHead>

      <div className="relative mx-auto my-1 grid h-[148px] w-[148px] flex-none place-items-center group-data-[mode=compact]/book:h-[92px] group-data-[mode=compact]/book:w-[92px] group-data-[mode=narrow]/book:h-[124px] group-data-[mode=narrow]/book:w-[124px]">
        {/* unslop-anything-ignore glow-shadow */}
        <span
          aria-hidden="true"
          className="ps-holo-gold absolute inset-0 rounded-full shadow-[0_7px_20px_rgba(120,90,30,.32),inset_0_0_0_2px_rgba(255,255,255,.45)] animate-ps-spin-slow motion-reduce:animate-none"
        />
        {/* unslop-anything-ignore glow-shadow */}
        <div
          style={{ background: "radial-gradient(circle at 50% 30%, #fdf3cf, #e6c873 54%, #b8902f)" }}
          className="relative z-[2] grid h-[108px] w-[108px] place-items-center content-center rounded-full border-[3px] border-[#fff6d8] text-center shadow-[inset_0_0_0_3px_rgba(255,255,255,.5),inset_0_-6px_14px_rgba(120,80,20,.35),0_3px_9px_rgba(0,0,0,.3)] group-data-[mode=compact]/book:h-[68px] group-data-[mode=compact]/book:w-[68px] group-data-[mode=narrow]/book:h-24 group-data-[mode=narrow]/book:w-24"
        >
          {/* unslop-anything-ignore gradient-text */}
          <span className="ps-foil font-ps-display text-[0.8125rem] font-extrabold tracking-[.12em]">{roman(info.number)}</span>
          <Icon name="crown" className="h-9 w-9 text-ps-gild-lo group-data-[mode=compact]/book:h-6 group-data-[mode=compact]/book:w-6" />
          <span className="font-ps-ceremony text-[0.9375rem] leading-none text-[#45300c] group-data-[mode=compact]/book:hidden">
            {standing.tier} {standing.division}
          </span>
        </div>
        {/* unslop-anything-ignore tracked-caps-label */}
        <span className="absolute -bottom-[7px] left-1/2 z-[3] -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-ps-ribbon to-ps-ribbon-hi px-[15px] py-1 font-ps-display text-[0.6875rem] font-extrabold uppercase tracking-[.08em] text-white shadow-[0_2px_6px_rgba(0,0,0,.32)]">
          {standing.tier} {standing.division}
        </span>
      </div>

      <p className="ps-num mb-3 mt-3 text-center font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft group-data-[mode=compact]/book:mb-1.5 group-data-[mode=compact]/book:mt-2">
        {t("temporada.seasonLine", { number: info.number, date: docDate(info.endsAt, locale) })}
        {days !== null && ` · ${t("temporada.daysLeft", { count: days })}`}
      </p>

      <ol className="mb-3 grid grid-cols-6 gap-1 group-data-[mode=compact]/book:mb-1.5">
        {ladder.map((rung, i) => {
          const done = progress.currentIndex >= 0 && i < progress.currentIndex
          const isCurrent = i === progress.currentIndex
          return (
            <li
              key={rung.key}
              aria-current={isCurrent ? "step" : "false"}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-[9px] px-0.5 py-2 group-data-[mode=compact]/book:gap-[3px] group-data-[mode=compact]/book:py-1",
                isCurrent && "bg-white/60 shadow-[0_2px_9px_rgba(80,60,30,.18)]",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "rounded-full border-2",
                  isCurrent
                    ? "h-[26px] w-[26px] border-white shadow-[0_2px_6px_rgba(0,0,0,.25)] group-data-[mode=compact]/book:h-5 group-data-[mode=compact]/book:w-5"
                    : "h-[18px] w-[18px] border-ps-ink/20 group-data-[mode=compact]/book:h-3.5 group-data-[mode=compact]/book:w-3.5",
                  done || isCurrent ? (TIER_BG[rung.key as StandingTier] ?? "bg-ps-ink/20") : "bg-ps-ink/[.12]",
                  done && "opacity-60",
                )}
              />
              <span
                className={cn(
                  "font-ps-mono text-[0.6875rem] font-medium",
                  isCurrent ? "font-bold text-ps-ink" : done ? "text-ps-ink-soft" : "text-ps-ink-faint",
                )}
              >
                {rung.name ?? rung.key}
              </span>
            </li>
          )
        })}
      </ol>

      <div className="flex-none">
        {progress.next ? (
          <>
            <p className="mb-1.5 flex items-baseline justify-between gap-2 font-ps-ceremony text-[0.9375rem]">
              <span>{t("temporada.progressTo", { name: progress.next.name ?? progress.next.key })}</span>
              <b className="ps-num font-ps text-[0.8125rem] font-semibold">
                {t("temporada.lpOf", { lp: format.number(standing.lp), target: format.number(target) })}
              </b>
            </p>
            <Bar value={progress.pct} label={t("temporada.progressTo", { name: progress.next.name ?? progress.next.key })} />
            <p className="mt-1.5 text-[0.71875rem] leading-[1.4] text-ps-ink-soft">
              {t("temporada.missing", { lp: format.number(progress.missingLp), wins: progress.winsNeeded })}
            </p>
          </>
        ) : (
          <p className="text-[0.8125rem] text-ps-ink-soft">{t("temporada.top")}</p>
        )}
      </div>

      {!compact && (
        <p className="mt-auto pt-3 text-[0.71875rem] leading-[1.4] text-ps-ink-soft">
          {t("temporada.rule", { win: LP_PER_WIN })}
        </p>
      )}
    </>
  )
}

function Cell({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="border-b border-ps-ink/22 py-3 odd:border-r odd:pr-3 even:pl-3 group-data-[mode=compact]/book:py-1.5">
      <dt className="font-ps-mono text-[0.71875rem] font-medium text-ps-ink-faint">{label}</dt>
      <dd className="ps-num my-1 font-ps text-[1.75rem] font-semibold leading-none tracking-[-.01em] group-data-[mode=compact]/book:my-0.5 group-data-[mode=compact]/book:text-xl">
        {value}
      </dd>
      <dd className="text-[0.71875rem] text-ps-ink-soft">{sub}</dd>
    </div>
  )
}

export function Cifras({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const format = useFormatter()
  const standing = book.data.season.data?.standing
  if (!standing) return null

  const total = standing.wins + standing.losses
  const winRate = total > 0 ? Math.round((standing.wins / total) * 100) : 0

  return (
    <>
      <LeafHead>{t("temporada.cifrasHeading")}</LeafHead>
      <dl className="grid grid-cols-2 border-t border-ps-ink/22">
        <Cell
          label={t("temporada.cells.lp")}
          value={format.number(standing.lp)}
          sub={t("temporada.cells.peak", { n: format.number(standing.peakLp) })}
        />
        <Cell
          label={t("temporada.cells.wins")}
          value={format.number(standing.wins)}
          sub={t("temporada.cells.losses", { n: format.number(standing.losses) })}
        />
        <Cell
          label={t("temporada.cells.rate")}
          value={t("common.percent", { pct: winRate })}
          sub={t("temporada.cells.battles", { n: format.number(standing.battles) })}
        />
        <Cell
          label={t("temporada.cells.position")}
          value={standing.regionRank ? `#${format.number(standing.regionRank)}` : "—"}
          sub={t("temporada.cells.positionSub")}
        />
      </dl>

      {standing.streak ? (
        <p className="mt-3 flex items-baseline justify-between gap-2 border-b border-ps-ink/22 pb-2 text-[0.8125rem]">
          <span className="text-ps-ink-soft">{t("temporada.cells.streak")}</span>
          <b className="ps-num font-ps font-semibold">{format.number(standing.streak)}</b>
        </p>
      ) : null}

      <p className="mt-auto pt-3 text-[0.71875rem] leading-[1.4] text-ps-ink-soft group-data-[mode=compact]/book:hidden">
        {t("temporada.onlyRanked")}
      </p>
    </>
  )
}
