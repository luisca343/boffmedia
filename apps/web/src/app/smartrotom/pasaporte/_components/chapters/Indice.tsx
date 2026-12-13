"use client"

// PAPER. The index leaf (contents + the class bar) and the «Próximos pasos» leaf, plus the few
// helpers every chapter shares: the leaf heading, the class name and the text of a next step.

import { useFormatter, useLocale, useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { ClassKey, Passport } from "../../_types"
import { CHAPTERS } from "../../_utils/chapters"
import { docDate } from "../../_utils/dates"
import { isCompetition, isEarned, sealInk } from "../../_utils/medals"
import { nextClass } from "../../_utils/ladder"
import { leafSteps, type NextStep } from "../../_utils/nextSteps"
import type { BookApi, ChapterProps } from "../Leaf"
import { Bar, Icon, Medal, WaxSeal, type IconName } from "../ui"

type T = ReturnType<typeof useTranslations>

// ── Shared by every chapter ──────────────────────────────────────────────────

const HEAD =
  "mb-3 flex-none border-b-2 border-ps-chapter pb-[9px] font-ps-ceremony text-[1.6875rem] font-normal leading-[1.1] text-ps-ink"

/** The leaf's title: Marcellus over the chapter's ink rule. No eyebrow above it. */
export function LeafHead({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn(HEAD, className)}>{children}</h2>
}

/** «Circuito de Kanto» reads as «Kanto» once a heading already says circuit. */
export function shortCircuit(name: string): string {
  return name.replace(/^Circuito de\s+/i, "")
}

/** A literal map: the class name is the API's `titleKey`, never an interpolated message id. */
const CLASS_KEY = {
  novato: "identidad.classes.novato",
  entrenador: "identidad.classes.entrenador",
  veterano: "identidad.classes.veterano",
  elite: "identidad.classes.elite",
  maestro: "identidad.classes.maestro",
} as const satisfies Record<ClassKey, string>

/** The name of a class. An unknown key (an API older than the web) falls back to the API's own title. */
export function classLabel(t: T, key: string | null | undefined, fallback?: string | null): string {
  if (key && key in CLASS_KEY) return t(CLASS_KEY[key as ClassKey])
  return fallback || "—"
}

export function profileClass(t: T, profile: Passport): string {
  return classLabel(t, profile.titleKey, profile.title)
}

/** The next class above the trainer's completion, from the API's own ladder. */
export function nextClassOf(profile: Passport) {
  return nextClass(profile.completionPct ?? 0, profile.classLadder ?? [])
}

// ── The text of a next step (cover slip and Pasos leaf) ──────────────────────

export interface StepView {
  title: string
  sub: string
  val: string
  /** 0-100, or null when the step has no bar. */
  pct: number | null
}

export function useStepView(): (step: NextStep, book: BookApi) => StepView {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const format = useFormatter()
  const n = (value: number) => format.number(value)

  return (step, book) => {
    switch (step.kind) {
      case "circuit":
        return {
          title: step.sealName,
          sub: t(step.last ? "steps.circuitLast" : "steps.circuit", {
            circuit: shortCircuit(step.circuit),
            done: step.done,
            total: step.total,
          }),
          val: `${step.done}/${step.total}`,
          pct: step.pct,
        }
      case "rank": {
        const number = book.data.season.data?.season?.number
        return {
          title: t("steps.rankTitle", { name: step.nextName }),
          sub: number
            ? t("steps.rankSub", { n: number, lp: n(step.missingLp) })
            : t("steps.rankSubBare", { lp: n(step.missingLp) }),
          val: `${n(step.lp)}/${n(step.nextAt)}`,
          pct: step.pct,
        }
      }
      case "firstBattle":
        return {
          title: t("steps.firstTitle"),
          sub: step.endsAt
            ? t("steps.firstSub", { name: step.seasonName, date: docDate(step.endsAt, locale) })
            : step.seasonName,
          val: "",
          pct: 0,
        }
      case "logro":
        return {
          title: step.name,
          sub: step.description,
          val: `${n(step.progress)}/${n(step.target)}`,
          pct: step.pct,
        }
      case "class":
        return {
          title: classLabel(t, step.nextKey),
          sub: t("steps.classSub", { at: step.at }),
          val: t("common.percent", { pct: Math.round(step.completion) }),
          pct: step.pct,
        }
    }
  }
}

// ── Índice ───────────────────────────────────────────────────────────────────

/** One line per chapter: what the trainer has there. «—» when its source did not answer. */
function useChapterNotes(book: BookApi): Record<(typeof CHAPTERS)[number]["key"], string> {
  const t = useTranslations("pasaporte")
  const { data, status } = book
  const ok = (key: keyof typeof status) => status[key] === "ok"
  const dash = "—"

  const profile = data.profile.data
  const standing = data.season.data?.standing

  const gyms = book.circuits.flatMap((c) => c.badges)
  const competitions = [...book.achievements.values()].filter(isCompetition)
  const logros = [...book.logros.values()]

  const stampsKnown = ok("bitacora") || status.bitacora === "empty"
  const milestonesKnown = ok("cronica") || status.cronica === "empty"

  return {
    indice: profile ? t("common.percent", { pct: Math.round(profile.completionPct) }) : dash,
    identidad: profile ? profileClass(t, profile) : dash,
    equipo:
      status.equipo === "offline"
        ? t("indice.notes.offline")
        : ok("equipo") || status.equipo === "empty"
          ? t("indice.notes.pokemon", { count: data.team.data?.length ?? 0 })
          : dash,
    medallas: ok("medallas")
      ? t("indice.notes.ofTotal", { done: gyms.filter(isEarned).length, total: gyms.length })
      : dash,
    competiciones: ok("competiciones")
      ? t("indice.notes.ofTotal", { done: competitions.filter(isEarned).length, total: competitions.length })
      : dash,
    temporada:
      ok("temporada") && standing
        ? `${standing.tier} ${standing.division}`
        : status.temporada === "empty"
          ? data.season.data?.season
            ? t("indice.notes.noBattles")
            : t("indice.notes.noSeason")
          : dash,
    logros: ok("logros")
      ? t("indice.notes.ofTotal", { done: logros.filter((l) => !!l.completed).length, total: logros.length })
      : dash,
    bitacora: stampsKnown ? t("indice.notes.stamps", { count: book.stamps.length }) : dash,
    cronica: milestonesKnown ? t("indice.notes.milestones", { count: book.milestones.length }) : dash,
  }
}

export function Indice({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const notes = useChapterNotes(book)
  const profile = book.data.profile.data
  const logros = book.data.logros.data

  const pct = profile ? Math.round(profile.completionPct) : null
  const next = profile ? nextClassOf(profile) : null
  const nextText = profile
    ? next
      ? t("indice.nextClass", { name: classLabel(t, next.key), at: next.min })
      : t("indice.maxClass")
    : null

  let summary = "—"
  if (profile && nextText) {
    const cls = profileClass(t, profile)
    summary = logros
      ? t("indice.summary", {
          done: logros.filter((l) => !!l.completed).length,
          total: logros.length,
          class: cls,
          next: nextText,
        })
      : t("indice.summaryBare", { class: cls, next: nextText })
  }

  return (
    <>
      <LeafHead>{t("indice.heading")}</LeafHead>
      <div className="flex min-h-0 flex-1 flex-col justify-between">
        <ol>
          {CHAPTERS.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={() => book.go.chapter(c.key)}
                className="flex min-h-9 w-full items-baseline gap-2.5 rounded-md px-1.5 py-2 text-left text-ps-ink hover:bg-white/50 group-data-[mode=compact]/book:min-h-6 group-data-[mode=compact]/book:py-1"
              >
                <span className={cn("ps-num w-[38px] flex-none font-ps-display text-[0.8125rem] font-bold", c.deep)}>
                  <span
                    aria-hidden="true"
                    className={cn("mr-1.5 inline-block h-3.5 w-1 rounded-sm align-[-2px]", c.seg)}
                  />
                  {c.no}
                </span>
                <span className="font-ps-ceremony text-[1.0625rem] group-data-[mode=compact]/book:text-[0.90625rem]">
                  {t(`chapters.${c.key}`)}
                </span>
                <span aria-hidden="true" className="flex-1 -translate-y-[3px] border-b-2 border-dotted border-ps-ink/22" />
                <span className="ps-num font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft">{notes[c.key]}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="ps-rule-t mt-2.5 flex-none pt-2.5 group-data-[mode=compact]/book:hidden">
          <p className="mb-[7px] flex items-baseline justify-between font-ps-ceremony text-[0.9375rem]">
            <span>{t("indice.complete")}</span>
            <b className="ps-num font-ps text-[1.1875rem] font-semibold tracking-[-.01em]">
              {pct === null ? "—" : t("common.percent", { pct })}
            </b>
          </p>
          <Bar value={pct ?? 0} label={t("indice.complete")} />
          <p className="mt-1.5 text-[0.71875rem] leading-[1.4] text-ps-ink-soft">{summary}</p>
        </div>
      </div>
    </>
  )
}

// ── Próximos pasos ───────────────────────────────────────────────────────────

/** The glyph at the head of a step: its seal, medal or arrow. */
function StepGlyph({ step, book }: { step: NextStep; book: BookApi }) {
  const compact = book.layout.mode === "compact"
  const size = compact ? 36 : 40
  let node: ReactNode
  if (step.kind === "circuit") {
    node = <WaxSeal earned={false} alt={step.sealName} tint={sealInk(step.sealId)} size={size} />
  } else if (step.kind === "logro" && step.tier) {
    node = <Medal tier={step.tier} size={compact ? 32 : 38} />
  } else {
    const icon: IconName =
      step.kind === "rank" ? "up" : step.kind === "firstBattle" ? "swords" : step.kind === "class" ? "star" : "medal"
    node = <Icon name={icon} className="h-6 w-6 text-ps-chapter-deep" />
  }
  return (
    <span
      aria-hidden="true"
      className="grid h-[46px] w-[46px] flex-none place-items-center group-data-[mode=compact]/book:h-[38px] group-data-[mode=compact]/book:w-[38px]"
    >
      {node}
    </span>
  )
}

export function Pasos({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const view = useStepView()
  const steps = leafSteps(book.steps, book.layout.mode)

  return (
    <>
      <LeafHead>{t("steps.title")}</LeafHead>
      {steps.length === 0 ? (
        <p className="text-[0.8125rem] text-ps-ink-soft">{t("steps.empty")}</p>
      ) : (
        <ul className="min-h-0 flex-1">
          {steps.map((step, i) => {
            const v = view(step, book)
            return (
              <li key={`${step.kind}-${i}`} className="ps-rule-b">
                <button
                  type="button"
                  onClick={() => book.go.jump(step.jump)}
                  className="flex w-full items-center gap-3 px-1.5 py-[11px] text-left text-ps-ink hover:bg-white/50 group-data-[mode=compact]/book:py-[7px]"
                >
                  <StepGlyph step={step} book={book} />
                  <span className="grid min-w-0 flex-1 gap-[3px]">
                    <span className="font-ps-ceremony text-base leading-[1.15] group-data-[mode=compact]/book:text-[0.90625rem]">
                      {v.title}
                    </span>
                    <span className="line-clamp-2 text-[0.71875rem] leading-[1.35] text-ps-ink-soft">{v.sub}</span>
                    {v.pct !== null && <Bar value={v.pct} thin label={v.title} />}
                  </span>
                  <span className="ps-num flex-none font-ps text-xs font-semibold">{v.val}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
