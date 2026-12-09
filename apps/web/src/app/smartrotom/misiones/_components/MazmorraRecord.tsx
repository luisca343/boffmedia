"use client"

import { useFormatter, useLocale, useNow, useTranslations } from "next-intl"
import type { DungeonPlayerStats, DungeonRecentRun } from "@boffmedia/shared"
import { cn } from "@/lib/utils"
import { formatClearTime } from "./MazmorraLeaderboard"

/** The rows' cut bottom edge, as the design's torn sheet. */
const TORN_BOTTOM =
  "polygon(0 0, 100% 0, 100% calc(100% - 7px), 94% 100%, 87% calc(100% - 6px), 79% 100%, 71% calc(100% - 7px), 62% calc(100% - 1px), 53% calc(100% - 7px), 44% 100%, 35% calc(100% - 6px), 26% 100%, 17% calc(100% - 7px), 8% calc(100% - 1px), 0 calc(100% - 6px))"

/**
 * «Tu marca»: the reader's best run (completed first, then deepest stage — the API's
 * findBestRun), engraved on a wooden plaque: floors, place, stage, time and curses.
 */
export function MazmorraRecord({ stats }: { stats: DungeonPlayerStats }) {
  const t = useTranslations("misiones.mazmorra.record")
  const tRuns = useTranslations("misiones.mazmorra.runs")
  const run = stats.mejorPartida
  if (!run) return null

  return (
    <section className="ms-plaque relative flex flex-col gap-2.5 px-5 py-3.5">
      <span aria-hidden="true" className="ms-clavo" style={{ top: 7, left: 7 }} />
      <span aria-hidden="true" className="ms-clavo" style={{ top: 7, right: 7 }} />
      <span aria-hidden="true" className="ms-clavo" style={{ bottom: 7, left: 7 }} />
      <span aria-hidden="true" className="ms-clavo" style={{ bottom: 7, right: 7 }} />
      <h2 className="ms-lab text-center text-ms-madera-oro">{t("title")}</h2>

      <div className="flex items-end gap-4">
        <p className="leading-none">
          <span
            className="text-[60px] font-semibold text-ms-madera-rotulo"
            style={{ textShadow: "0 -1px 0 rgba(0,0,0,.85), 0 1px 0 rgba(255,220,170,.22)" }}
          >
            {run.pisosSuperados}
          </span>
          <span className="block pt-1 text-[15px] text-[#D2BC8C]">{t("floors", { count: run.pisosSuperados })}</span>
        </p>
        <p
          className="ml-auto flex h-[74px] w-[74px] flex-none rotate-6 flex-col items-center justify-center gap-[3px] rounded-full text-ms-tinta"
          style={{
            background: "radial-gradient(circle,#F6E7B2 0 52%,#D9A441 53% 60%,#8A6420 61% 64%,#C2371B 65%)",
            boxShadow: "inset 0 0 0 2px #5E1408, 0 3px 5px rgba(0,0,0,.6)",
          }}
        >
          <span className="text-[26px] font-bold leading-none">#{stats.rank}</span>
          <span className="text-xs leading-none">{t("rank")}</span>
        </p>
      </div>

      <ul className="grid grid-cols-3 gap-2 border-t border-[rgba(255,214,150,.2)] pt-2.5">
        <li className="min-w-0">
          <span className="ms-lab block text-[#D2BC8C]">{t("stage")}</span>
          <span className="block truncate text-xl font-semibold">{tRuns("stage", { count: run.etapaFinal })}</span>
        </li>
        <li>
          <span className="ms-lab block text-[#D2BC8C]">{t("time")}</span>
          <span className="block text-xl font-semibold">{formatClearTime(run.duracionMs)}</span>
        </li>
        <li>
          <span className="ms-lab block text-[#D2BC8C]">{t("curses")}</span>
          <span className="block text-xl font-semibold">{run.maldiciones.length}</span>
        </li>
      </ul>
    </section>
  )
}

/** The same mark as one compact line, for when the aside has wrapped under the slate. */
export function MazmorraStrip({ stats }: { stats: DungeonPlayerStats }) {
  const t = useTranslations("misiones.mazmorra.record")
  const tRuns = useTranslations("misiones.mazmorra.runs")
  const run = stats.mejorPartida
  if (!run) return null
  return (
    <section
      aria-label={t("title")}
      className="ms-plaque relative flex flex-wrap items-baseline gap-x-5 gap-y-0.5 px-4 py-2"
    >
      <h2 className="ms-lab text-ms-madera-oro">{t("title")}</h2>
      <p className="text-[22px] font-semibold leading-tight text-ms-madera-rotulo">
        {t("stripFloors", { count: run.pisosSuperados })}
      </p>
      <p className="text-[15px] text-[#D2BC8C]">
        <span className="text-xl font-semibold text-ms-madera-rotulo">#{stats.rank}</span> {t("rank")}
      </p>
      <p className="text-[15px] text-[#D2BC8C]">
        {t("stage")} <span className="text-lg font-semibold text-ms-madera-rotulo">{tRuns("stage", { count: run.etapaFinal })}</span>
      </p>
    </section>
  )
}

/** «Hoy», «Ayer» or «Hace 3 días»: the days since the run, by calendar day. */
function useRelativeDay() {
  const t = useTranslations("misiones.mazmorra.runs")
  const format = useFormatter()
  const now = useNow()
  const locale = useLocale()
  return (iso: string) => {
    const date = new Date(iso)
    const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
    const days = Math.round((day(now) - day(date)) / 86_400_000)
    if (days <= 0) return t("today")
    if (days === 1) return t("yesterday")
    const text = format.relativeTime(date, now)
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
  }
}

/**
 * «Tus últimas partidas»: the five newest runs on a torn sheet — when, how deep,
 * how it ended, how long, how many deaths and who went along.
 */
export function MazmorraRuns({ runs, username }: { runs: DungeonRecentRun[]; username: string | null }) {
  const t = useTranslations("misiones.mazmorra.runs")
  const when = useRelativeDay()
  if (runs.length === 0) return null

  return (
    <section className="ms-pp ms-papel-carta ms-rB mx-1.5 self-stretch">
      <span aria-hidden="true" className="ms-clavo ms-pin-rojo ms-pin-c" />
      <div className="ms-pp-b gap-2" style={{ padding: "12px 16px 18px", clipPath: TORN_BOTTOM }}>
        <h2 className="ms-eti">{t("title")}</h2>
        <ul className="flex flex-col text-[#3A2C1A]">
          {runs.map((run, index) => {
            const others = run.party.filter((name) => name.toLowerCase() !== (username ?? "").toLowerCase())
            const status = run.completada ? t("completed") : run.abandono ? t("abandoned") : t("unfinished")
            return (
              <li
                key={`${run.fecha}-${index}`}
                className={cn("flex flex-col py-[3px]", index > 0 && "border-t border-dashed border-[#B79A63]")}
              >
                <p className="ms-typed flex flex-wrap justify-between gap-x-2.5 !text-sm">
                  <span className="whitespace-nowrap">
                    {when(run.fecha)} · {t("floor", { count: run.pisosSuperados })}
                  </span>
                  <span className="whitespace-nowrap">{status}</span>
                </p>
                <p className="text-[13px] leading-tight text-ms-tinta-suave">
                  {t("stage", { count: run.etapaFinal })} · {formatClearTime(run.duracionMs)} · {t("deaths", { count: run.muertes })} ·{" "}
                  {others.length > 0 ? t("party", { names: others.join(", ") }) : t("solo")}
                </p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
