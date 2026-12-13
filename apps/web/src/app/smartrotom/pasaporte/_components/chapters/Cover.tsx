"use client"

// The two boards of the book (navy buckram, gold foil) and the paper slip that lies beside the
// closed front cover. The boards are hard leaves: `Leaf` gives them no padding and no folio, so
// they paint themselves. Sizes are in `em` from the layout's cover size, as in the design.

import { useTranslations } from "next-intl"
import { useId, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { ASSET, staticAsset } from "@/lib/assets"
import { slipSteps } from "../../_utils/nextSteps"
import type { BookApi, ChapterProps } from "../Leaf"
import { Bar, Button, Icon, Skeleton } from "../ui"
import { useStepView } from "./Indice"

/** The buckram cloth: a stack of gradients, which is the one thing Tailwind cannot say. */
const CLOTH = {
  background:
    "radial-gradient(130% 90% at 50% 0%, rgba(255,255,255,.07), transparent 55%), linear-gradient(160deg, rgb(var(--ps-navy)), rgb(var(--ps-navy-deep)) 55%, rgb(12 21 40))",
}

/** Em size of the board's lettering, per layout (the phone only ever shows the small closed cover). */
const BOARD_TEXT =
  "text-[16px] group-data-[mode=narrow]/book:text-[13.6px] group-data-[mode=compact]/book:text-[9.2px] group-data-[mode=phone]/book:text-[7.4px]"

const EMBLEM = staticAsset(ASSET.smartrotom.img, "apps/pasaporte/emblema.webp")

/** r = 56.5 and a 7-wide stroke in the 120-unit viewBox: a ring from 94 % to 100 % of the radius. */
const R = 56.5
const CIRCUMFERENCE = 2 * Math.PI * R

// ── Front board ──────────────────────────────────────────────────────────────

export function Cover({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const { profile } = book.data
  const issued = book.issued
  const data = profile.data
  const pct = data ? Math.max(0, Math.min(100, Math.round(data.completionPct ?? 0))) : 0

  let name: ReactNode = null
  let completion: string | null = null
  if (!issued) {
    name = <span className="text-ps-chrome-fg/60">{t("cover.unissued")}</span>
  } else if (data) {
    name = data.username
    completion = t("cover.complete", { pct })
  } else if (profile.isPending) {
    name = (
      <>
        <span aria-hidden="true">· · ·</span>
        <span className="sr-only">{t("states.loading")}</span>
      </>
    )
  } else {
    name = <span aria-hidden="true">—</span>
  }

  return (
    <div
      style={CLOTH}
      className={cn(
        "ps-buckram ps-emboss relative flex h-full w-full flex-col items-center justify-between overflow-hidden text-center text-ps-chrome-fg",
        "px-[2em] pb-[3.6em] pt-[4.4em]",
        "group-data-[mode=compact]/book:px-[1.2em] group-data-[mode=compact]/book:pb-[2.4em] group-data-[mode=compact]/book:pt-[2.8em]",
        "group-data-[mode=phone]/book:px-[1.2em] group-data-[mode=phone]/book:pb-[3em] group-data-[mode=phone]/book:pt-[3.4em]",
        BOARD_TEXT,
      )}
    >
      <div className="relative z-[2]">
        {/* unslop-anything-ignore tracked-caps-label */}
        <p className="font-ps-mono text-[max(.72em,10.5px)] font-medium uppercase tracking-[.42em] text-ps-gild-hi group-data-[mode=narrow]/book:tracking-[.34em] group-data-[mode=compact]/book:tracking-[.14em] group-data-[mode=phone]/book:tracking-[.06em]">
          {t("cover.government")}
        </p>
        {/* unslop-anything-ignore tracked-caps-label, gradient-text */}
        <h1 className="ps-foil my-[.2em] pl-[.14em] font-ps-display text-[3.7em] font-semibold uppercase leading-none tracking-[.14em]">
          {t("cover.title")}
        </h1>
        {/* unslop-anything-ignore tracked-caps-label */}
        <p className="font-ps-mono text-[max(.7em,10.5px)] font-medium uppercase tracking-[.3em] text-ps-chrome-fg/80 group-data-[mode=narrow]/book:tracking-[.2em] group-data-[mode=compact]/book:tracking-[.14em] group-data-[mode=phone]/book:tracking-[.06em]">
          {t("cover.subtitle")}
        </p>
      </div>

      <div className="relative z-[2] grid h-[12.4em] w-[12.4em] place-items-center">
        <svg viewBox="0 0 120 120" aria-hidden="true" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(0,0,0,.4)" strokeWidth="7" />
          {issued && data && (
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke="rgb(var(--ps-gild))"
              strokeWidth="7"
              strokeDasharray={CIRCUMFERENCE.toFixed(1)}
              strokeDashoffset={(CIRCUMFERENCE * (1 - pct / 100)).toFixed(1)}
            />
          )}
        </svg>
        {/* The state crest is an asset, not an icon: the wreath does not survive a stroked redraw. */}
        <img
          src={EMBLEM}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="h-auto w-[7.6em] drop-shadow-[0_.3em_.5em_rgba(0,0,0,.4)]"
        />
      </div>

      <div className="relative z-[2]">
        {completion && (
          /* unslop-anything-ignore tracked-caps-label */
          <p className="ps-num mt-[.5em] font-ps-display text-[max(.82em,11px)] font-semibold uppercase tracking-[.14em] text-ps-gild-hi">
            {completion}
          </p>
        )}
        <p className="mt-[.35em] font-ps-ceremony text-[1.75em] leading-[1.1] text-ps-gild-hi">{name}</p>
        {/* unslop-anything-ignore tracked-caps-label */}
        <p className="mt-[.35em] font-ps-mono text-[max(.7em,10.5px)] font-medium uppercase tracking-[.16em] text-ps-chrome-fg/80 group-data-[mode=compact]/book:tracking-[.06em] group-data-[mode=phone]/book:tracking-[.02em]">
          {issued && data?.region ? t("cover.footer", { region: data.region }) : t("cover.footerBare")}
        </p>
      </div>
    </div>
  )
}

// ── Back board ───────────────────────────────────────────────────────────────

export function BackCover() {
  const t = useTranslations("pasaporte")
  return (
    <div
      style={CLOTH}
      className={cn(
        "ps-buckram ps-emboss relative flex h-full w-full flex-col items-center justify-center gap-[1.6em] overflow-hidden text-center text-ps-chrome-fg",
        BOARD_TEXT,
      )}
    >
      <img src={EMBLEM} alt="" aria-hidden="true" draggable={false} className="relative z-[2] h-auto w-[5em] opacity-60" />
      {/* unslop-anything-ignore tracked-caps-label */}
      <p className="relative z-[2] font-ps-mono text-[max(.7em,10.5px)] font-medium uppercase tracking-[.3em] text-ps-chrome-fg/80 group-data-[mode=compact]/book:tracking-[.14em]">
        {t("backCover.government", { year: new Date().getFullYear() })}
      </p>
      {/* unslop-anything-ignore tracked-caps-label */}
      <p className="relative z-[2] max-w-[80%] font-ps-mono text-[max(.7em,10.5px)] font-medium uppercase tracking-[.16em] text-ps-chrome-fg/80 group-data-[mode=compact]/book:tracking-[.06em]">
        {t("backCover.property")}
      </p>
    </div>
  )
}

// ── The slip beside the closed cover ─────────────────────────────────────────

const SLIP =
  "relative flex-none w-[300px] rotate-[1.2deg] rounded-[3px] bg-[linear-gradient(180deg,#f6efdf,#ebe1cd)] px-[18px] pb-4 pt-[18px] text-ps-ink " +
  "shadow-[0_14px_30px_rgba(0,0,0,.45)] before:absolute before:inset-x-0 before:top-0 before:h-[5px] before:opacity-55 before:content-[''] " +
  "before:[background:repeating-linear-gradient(90deg,rgb(var(--ps-gild-lo))_0_8px,transparent_8px_12px)] " +
  "group-data-[mode=compact]/book:w-[246px] group-data-[mode=compact]/book:px-3.5 group-data-[mode=compact]/book:pb-3 group-data-[mode=compact]/book:pt-3.5 " +
  "group-data-[mode=phone]/book:w-[min(322px,calc(100vw-24px))] group-data-[mode=phone]/book:rotate-0"

const SLIP_H2 =
  "mb-2.5 mt-1 font-ps-ceremony text-[1.375rem] font-normal leading-[1.1] group-data-[mode=compact]/book:mb-1.5 group-data-[mode=compact]/book:text-[1.125rem]"

function SlipShell({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <aside aria-labelledby={id} className={SLIP}>
      <h2 id={id} className={SLIP_H2}>
        {title}
      </h2>
      {children}
    </aside>
  )
}

/**
 * «Próximos pasos» for the closed cover, or whatever the cover has to say instead: the profile
 * is still loading, the registry did not answer, or there is no passport yet.
 */
export function CoverSlip({ book }: { book: BookApi }) {
  const t = useTranslations("pasaporte")
  const view = useStepView()
  const id = useId()
  const { profile } = book.data

  // Someone else's passport that was never issued: told as a fact about THEM, never as the
  // reader's own missing passport, and without a name (no route answers one).
  if (!book.issued && book.visitor) {
    return (
      <SlipShell id={id} title={t("visitor.noEmitido.title")}>
        <Icon name="lock" className="mb-1.5 h-[26px] w-[26px] text-ps-chapter-deep" />
        <p className="text-[0.71875rem] leading-[1.4] text-ps-ink-soft">{t("visitor.noEmitido.body")}</p>
      </SlipShell>
    )
  }

  if (!book.issued) {
    return (
      <SlipShell id={id} title={t("slip.noPassport.title")}>
        <Icon name="lock" className="mb-1.5 h-[26px] w-[26px] text-ps-chapter-deep" />
        <p className="text-[0.71875rem] leading-[1.4] text-ps-ink-soft">{t("slip.noPassport.body")}</p>
      </SlipShell>
    )
  }

  if (profile.isError) {
    return (
      <SlipShell id={id} title={t("slip.error.title")}>
        <div role="alert">
          <Icon name="alert" className="mb-1.5 h-[26px] w-[26px] text-ps-bad" />
          <p className="mb-3 text-[0.71875rem] leading-[1.4] text-ps-ink-soft">{t("states.error.body")}</p>
        </div>
        <Button variant="paper" size="md" className="w-full" onClick={() => profile.refetch()}>
          {t("states.retry")}
        </Button>
        {!book.visitor && <p className="mt-2 text-center text-[0.6875rem] text-ps-ink-faint">{t("slip.error.hint")}</p>}
      </SlipShell>
    )
  }

  if (profile.isPending) {
    return (
      <SlipShell id={id} title={t("slip.loading")}>
        <div role="status" aria-busy="true" className="grid gap-2.5">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-4/5" />
          <Skeleton className="h-9 w-3/5" />
        </div>
      </SlipShell>
    )
  }

  if (book.visitor) {
    return (
      <SlipShell id={id} title={t("visitor.slip", { name: profile.data?.username ?? "" })}>
        <p className="text-[0.71875rem] leading-[1.4] text-ps-ink-soft">{t("visitor.slipBody")}</p>
        <Button variant="paper" size="md" className="mt-3 w-full" onClick={book.open}>
          {t("visitor.open")}
          <Icon name="arrow" className="h-4 w-4" />
        </Button>
        <p className="mt-2 text-center text-[0.6875rem] text-ps-ink-faint group-data-[mode=compact]/book:hidden">
          {t("slip.drag")}
        </p>
      </SlipShell>
    )
  }

  const steps = slipSteps(book.steps, book.layout.mode)

  return (
    <SlipShell id={id} title={t("steps.title")}>
      {steps.length > 0 && (
        <ul>
          {steps.map((step, i) => {
            const v = view(step, book)
            return (
              <li key={`${step.kind}-${i}`} className={cn(i > 0 && "border-t border-dashed border-ps-ink/22")}>
                <button
                  type="button"
                  onClick={() => book.go.jump(step.jump)}
                  className="group grid w-full gap-[5px] py-[9px] text-left group-data-[mode=compact]/book:py-1.5"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-ps-ceremony text-[0.9375rem] group-hover:underline">{v.title}</span>
                    <span className="ps-num flex-none font-ps text-[0.71875rem] font-semibold text-ps-ink-soft">{v.val}</span>
                  </span>
                  <span className="line-clamp-2 text-[0.71875rem] leading-[1.35] text-ps-ink-soft">{v.sub}</span>
                  {v.pct !== null && <Bar value={v.pct} thin fill="bg-ps-gild-lo" label={v.title} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Button variant="paper" size="md" className="mt-3 w-full" onClick={book.open}>
        {t("slip.open")}
        <Icon name="arrow" className="h-4 w-4" />
      </Button>
      <p className="mt-2 text-center text-[0.6875rem] text-ps-ink-faint group-data-[mode=compact]/book:hidden">
        {t("slip.drag")}
      </p>
    </SlipShell>
  )
}
