"use client"

// DESK. The bottom chrome: turn, where am I, the nine chapters, the lamp, the menu.
// Must sit INSIDE the book root (`group/book` + `data-mode`): its sizes read the mode from there.

import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { ChapterKey } from "../_types"
import type { Readout } from "../_utils/book"
import { CHAPTERS } from "../_utils/chapters"
import type { LayoutMode } from "../_utils/layout"
import { Icon } from "./ui"

export interface BookBarProps {
  mode: LayoutMode
  /** No passport: every control is disabled and the book is the closed cover. */
  issued: boolean
  /** Where the book is open. `chapter` is `cover` / `back` on the boards. */
  readout: Readout
  atStart: boolean
  atEnd: boolean
  uv: boolean
  /** The game server does not answer (Equipo is `offline`): a small chip says so. */
  offline: boolean
  menuOpen: boolean
  onPrev: () => void
  onNext: () => void
  onChapter: (key: ChapterKey) => void
  onToggleUv: () => void
  onMenu: () => void
  /** Phone: opens the chapters sheet. */
  onChapters: () => void
}

/** A square bar button: foil outline on the desk, a dimmed outline when disabled. */
const NAV =
  "grid h-10 w-10 flex-none place-items-center rounded-[10px] border border-ps-gild-hi/30 text-ps-gild-hi transition-colors " +
  "hover:bg-ps-gild-hi/10 disabled:pointer-events-none disabled:border-ps-chrome-muted/20 disabled:bg-transparent disabled:text-ps-chrome-muted/55 " +
  "group-data-[mode=compact]/book:h-[34px] group-data-[mode=compact]/book:w-[34px] group-data-[mode=compact]/book:rounded-lg " +
  "group-data-[mode=phone]/book:h-11 group-data-[mode=phone]/book:w-11"

/** Chapters with a short name for the narrow and compact bars (`chapters.short.*`). */
const SHORT_NAMES = { competiciones: true } as const
type ShortKey = keyof typeof SHORT_NAMES

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-[rgba(255,150,135,.5)] bg-[rgba(154,51,44,.25)] px-2.5 py-1 text-[0.71875rem] font-semibold text-[#ffd0c8]">
      {children}
    </span>
  )
}

export function BookBar({
  mode,
  issued,
  readout,
  atStart,
  atEnd,
  uv,
  offline,
  menuOpen,
  onPrev,
  onNext,
  onChapter,
  onToggleUv,
  onMenu,
  onChapters,
}: BookBarProps) {
  const t = useTranslations("pasaporte")

  const onCover = readout.chapter === "cover"
  const onBack = readout.chapter === "back"
  const closed = onCover || onBack
  const current = closed ? null : (readout.chapter as ChapterKey)

  const reading = onCover
    ? t("bar.cover")
    : onBack
      ? t("bar.backCover")
      : readout.m > 1
        ? t("bar.readout", { chapter: t(`chapters.${current}`), n: readout.n, m: readout.m })
        : t(`chapters.${current}`)

  const currentIndex = current ? CHAPTERS.findIndex((c) => c.key === current) : -1

  return (
    <footer
      className={cn(
        "relative z-30 flex h-[60px] flex-none items-center gap-4 border-t border-ps-gild/30 bg-[rgb(8_14_28/.72)] px-[18px] font-ps",
        "group-data-[mode=narrow]/book:h-14 group-data-[mode=narrow]/book:gap-2.5",
        "group-data-[mode=compact]/book:h-11 group-data-[mode=compact]/book:gap-2 group-data-[mode=compact]/book:px-2.5",
        "group-data-[mode=phone]/book:h-16 group-data-[mode=phone]/book:gap-2 group-data-[mode=phone]/book:px-2.5",
      )}
    >
      <div className="flex flex-none items-center gap-1.5 group-data-[mode=phone]/book:flex-1">
        <button type="button" className={NAV} onClick={onPrev} disabled={!issued || atStart} aria-label={t("bar.prev")}>
          <Icon name="chevL" className="h-5 w-5" />
        </button>

        {/* Desk modes: the reading is text. It is the polite live region, so a turn is announced. */}
        <div
          className={cn(
            "min-w-[8.25rem] text-center group-data-[mode=narrow]/book:min-w-[8.25rem] group-data-[mode=compact]/book:min-w-[7rem]",
            "group-data-[mode=phone]/book:hidden",
          )}
        >
          <p
            aria-live="polite"
            className="whitespace-nowrap font-ps-ceremony text-[0.9375rem] text-ps-chrome-fg group-data-[mode=compact]/book:text-[0.84375rem]"
          >
            {reading}
          </p>
          {mode === "wide" && !closed && readout.m > 1 && (
            <p className="ps-num font-ps-mono text-[0.6875rem] text-ps-chrome-muted">
              {t("bar.sheet", { n: readout.n, m: readout.m })}
            </p>
          )}
        </div>

        {/* Phone: the reading doubles as the chapters button. */}
        <button
          type="button"
          onClick={onChapters}
          disabled={!issued}
          className={cn(
            "hidden h-11 flex-1 items-center justify-center gap-2 rounded-[10px] border border-ps-gild-hi/30 font-ps-ceremony text-[0.9375rem] text-ps-chrome-fg",
            "hover:bg-ps-gild-hi/10 disabled:pointer-events-none disabled:border-ps-chrome-muted/20 disabled:text-ps-chrome-muted/55",
            "group-data-[mode=phone]/book:flex",
          )}
        >
          <Icon name="book" className="h-[1.0625rem] w-[1.0625rem]" />
          <span className="truncate">{reading}</span>
          <span className="sr-only">{t("bar.chaptersButton")}</span>
        </button>

        <button type="button" className={NAV} onClick={onNext} disabled={!issued || atEnd} aria-label={t("bar.next")}>
          <Icon name="chevR" className="h-5 w-5" />
        </button>
      </div>

      <ol
        aria-label={t("bar.chapters")}
        className="flex min-w-0 flex-1 gap-1 group-data-[mode=narrow]/book:gap-[3px] group-data-[mode=compact]/book:gap-[2px] group-data-[mode=phone]/book:hidden"
      >
        {CHAPTERS.map((c, i) => {
          const lit = i === currentIndex
          const name = t(`chapters.${c.key}`)
          // The names are never cut: where the bar is tight, the long ones have a short form.
          const label =
            (mode === "narrow" || mode === "compact") && c.key in SHORT_NAMES
              ? t(`chapters.short.${c.key as ShortKey}`)
              : name
          return (
            <li key={c.key} className="min-w-0 flex-1">
              <button
                type="button"
                disabled={!issued}
                aria-label={name}
                aria-current={lit ? "true" : undefined}
                onClick={() => onChapter(c.key)}
                className={cn(
                  "grid w-full gap-[5px] px-0 pb-[5px] pt-1.5 text-center text-ps-chrome-muted transition-colors",
                  "before:h-1 before:rounded-sm before:bg-ps-chrome-fg/[.16] before:content-['']",
                  "hover:text-white disabled:pointer-events-none disabled:text-ps-chrome-muted/55",
                  "group-data-[mode=compact]/book:gap-[3px] group-data-[mode=compact]/book:px-0 group-data-[mode=compact]/book:py-[3px]",
                  lit && "text-ps-gild-hi before:bg-ps-gild-hi",
                )}
              >
                <span aria-hidden="true" className="whitespace-nowrap text-[0.71875rem] font-semibold group-data-[mode=compact]/book:text-[0.6875rem]">
                  {label}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="flex flex-none items-center gap-2">
        {offline && (
          <span title={t("bar.offlineTitle")}>
            <Chip>
              <Icon name="off" className="h-3.5 w-3.5" />
              <span className="group-data-[mode=narrow]/book:sr-only group-data-[mode=compact]/book:sr-only group-data-[mode=phone]/book:sr-only">
                {t("bar.offline")}
              </span>
            </Chip>
          </span>
        )}

        <button
          type="button"
          onClick={onToggleUv}
          aria-pressed={uv}
          title={uv ? t("lamp.off") : t("lamp.on")}
          className={cn(
            "flex h-10 items-center gap-2 whitespace-nowrap rounded-[10px] border px-[13px] text-[0.78125rem] font-semibold transition-colors",
            "group-data-[mode=narrow]/book:gap-1.5 group-data-[mode=narrow]/book:px-2.5",
            "group-data-[mode=compact]/book:h-[34px] group-data-[mode=compact]/book:px-[9px]",
            "group-data-[mode=phone]/book:h-11 group-data-[mode=phone]/book:px-3",
            uv
              ? "border-[#8ff0d0] bg-[#8ff0d0] text-[#0b2a2a]"
              : "border-ps-gild-hi/30 text-ps-gild-hi hover:bg-ps-gild-hi/10",
          )}
        >
          <Icon name="lamp" className="h-[1.125rem] w-[1.125rem]" />
          <span className="group-data-[mode=narrow]/book:sr-only group-data-[mode=compact]/book:sr-only group-data-[mode=phone]/book:sr-only">
            {t("lamp.on")}
          </span>
          <span aria-hidden="true" className="hidden group-data-[mode=narrow]/book:inline group-data-[mode=phone]/book:inline">
            {t("lamp.short")}
          </span>
        </button>

        <button
          type="button"
          onClick={onMenu}
          aria-label={t("bar.menu")}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          className={cn(NAV, "group-data-[mode=phone]/book:hidden")}
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
      </div>
    </footer>
  )
}
