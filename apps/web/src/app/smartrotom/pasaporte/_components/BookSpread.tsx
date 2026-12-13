"use client"

// DESK + PAPER. The paper on the desk: the stage (scaled, scrollable only when it must be), the
// spread at the layout's geometry, the edge tabs, the corner handles, the turn layer, page
// thickness, the slip beside the cover and the stamp slip beside a Bitácora page.
//
// Pure presentation of state `PassportBook` owns. Sizes come from the book root's `--ps-pw`,
// `--ps-ph`, `--ps-tab` (set from `layoutFor`) and its `data-mode`, so nothing here measures.

import { useTranslations } from "next-intl"
import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { cn } from "@/lib/utils"
import type { ChapterKey } from "../_types"
import type { Position, Spread } from "../_utils/book"
import { CHAPTERS } from "../_utils/chapters"
import { StampDetail } from "./BookOverlays"
import { CoverSlipView, Leaf, leafIds, type BookApi } from "./Leaf"
import { Icon } from "./ui"

export interface BookSpreadProps {
  book: BookApi
  spread: Spread
  position: Position
  /** Index of `position` among all positions, and how many there are. */
  at: number
  total: number
  /** The turn layer in flight. Keyed by `n` so a new turn remounts (restarts) it; `null` = still. */
  turn: { dir: "next" | "prev"; n: number } | null
  /** The chapter the book is open on; `null` on a cover. */
  current: ChapterKey | null
  onTurn: (dir: "next" | "prev") => void
  onChapter: (key: ChapterKey) => void
  /** Close the stamp slip (the slip's own button). */
  onCloseSlip: () => void
}

// ── Page thickness: how many leaves are left on a side → how thick the stack is ──

const STACK_R = { 3: "ps-leaves-r-3", 6: "ps-leaves-r-6", 9: "ps-leaves-r-9", 12: "ps-leaves-r" } as const
const STACK_L = { 3: "ps-leaves-l-3", 6: "ps-leaves-l-6", 9: "ps-leaves-l-9", 12: "ps-leaves-l" } as const

function steps(remaining: number): 3 | 6 | 9 | 12 {
  if (remaining <= 3) return 3
  if (remaining <= 6) return 6
  if (remaining <= 9) return 9
  return 12
}

// ── The corner drag: direct style writes, state changes only on release ──────

function dragCorner(e: ReactPointerEvent<HTMLElement>, dir: 1 | -1, turn: () => void) {
  const el = e.currentTarget
  const x0 = e.clientX
  let moved = 0
  try {
    el.setPointerCapture(e.pointerId)
  } catch {
    /* a synthetic pointer cannot be captured: the drag still works through the listeners */
  }
  const move = (ev: PointerEvent) => {
    moved = Math.max(0, (x0 - ev.clientX) * dir)
    el.style.setProperty("--peel", `${Math.min(220, 30 + moved)}px`)
  }
  const end = () => {
    el.removeEventListener("pointermove", move)
    el.removeEventListener("pointerup", up)
    el.removeEventListener("pointercancel", end)
    el.style.removeProperty("--peel")
  }
  const up = () => {
    end()
    // A click (< 6 px) or a real drag (> 40 px) turns; anything between snaps back.
    if (moved < 6 || moved > 40) turn()
  }
  el.addEventListener("pointermove", move)
  el.addEventListener("pointerup", up)
  el.addEventListener("pointercancel", end)
}

// ── Edge tabs ────────────────────────────────────────────────────────────────

function EdgeTabs({
  current,
  onChapter,
}: {
  current: ChapterKey | null
  onChapter: (key: ChapterKey) => void
}) {
  const t = useTranslations("pasaporte")

  // Up/Down move between the tabs (roving tabindex: only the current tab is in the Tab order).
  function onKeyDown(e: ReactKeyboardEvent<HTMLElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button"))
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    e.preventDefault()
    tabs[(i + (e.key === "ArrowDown" ? 1 : tabs.length - 1)) % tabs.length].focus()
  }

  return (
    <nav
      aria-label={t("bar.chapters")}
      onKeyDown={onKeyDown}
      className="absolute left-[calc(100%+6px)] top-4 z-[1] flex flex-col gap-1 group-data-[mode=compact]/book:top-2 group-data-[mode=compact]/book:gap-[3px]"
    >
      {CHAPTERS.map((c, i) => {
        const lit = c.key === current
        const name = t(`chapters.${c.key}`)
        return (
          <button
            key={c.key}
            type="button"
            aria-label={name}
            aria-current={lit ? "true" : undefined}
            tabIndex={lit || (!current && i === 0) ? 0 : -1}
            onClick={() => onChapter(c.key)}
            className={cn(
              "group/tab relative grid w-[var(--ps-tab)] place-items-center rounded-r-[7px] font-ps-display text-[0.8125rem] font-bold text-white",
              "h-[58px] shadow-[2px_2px_0_rgba(0,0,0,.35)] transition-[width,filter] duration-150 hover:brightness-[1.15]",
              "group-data-[mode=narrow]/book:h-[54px] group-data-[mode=compact]/book:h-[34px] group-data-[mode=compact]/book:text-[0.6875rem]",
              c.tab,
              lit && "w-[calc(var(--ps-tab)+9px)] shadow-[2px_2px_0_rgba(0,0,0,.35),inset_-3px_0_0_rgb(var(--ps-gild-hi))]",
            )}
          >
            <span aria-hidden="true" className="ps-num">
              {c.no}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute right-[calc(100%+6px)] top-1/2 z-[5] -translate-y-1/2 whitespace-nowrap rounded-md bg-ps-paper px-2.5 py-1",
                "font-ps-ceremony text-sm font-normal text-ps-ink opacity-0 shadow-[0_4px_12px_rgba(0,0,0,.4)] transition-opacity duration-100",
                "group-hover/tab:opacity-100 group-focus-visible/tab:opacity-100",
              )}
            >
              {name}
            </span>
          </button>
        )
      })}
    </nav>
  )
}

// ── The stamp slip (desktop: a non-modal aside beside the page) ───────────────

function StampSlip({
  book,
  stampId,
  over,
  onClose,
}: {
  book: BookApi
  stampId: string
  /** Which page the slip lies on: the stamp is on the other one. */
  over: "left" | "right"
  onClose: () => void
}) {
  const t = useTranslations("pasaporte")
  const close = useRef<HTMLButtonElement>(null)

  // Focus moves in when the slip opens and returns to the stamp when it closes — unless the
  // reader already moved on (then focus is wherever they put it).
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    close.current?.focus()
    return () => {
      const active = document.activeElement
      if ((!active || active === document.body || !active.isConnected) && opener?.isConnected) opener.focus()
    }
  }, [])

  return (
    <aside
      aria-label={t("slip.label")}
      className={cn(
        "absolute bottom-[58px] z-[15] w-72 rounded-[3px] p-4 pb-3.5 text-ps-ink",
        "bg-[linear-gradient(180deg,#fbf6ea,#f1e8d6)] shadow-[0_10px_24px_rgba(60,40,20,.4)]",
        over === "right" ? "left-[calc(var(--ps-pw)+46px)]" : "left-[46px]",
      )}
    >
      <button
        ref={close}
        type="button"
        onClick={onClose}
        aria-label={t("slip.close")}
        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-[10px] border border-ps-ink/35 text-ps-ink hover:bg-ps-ink/[.08]"
      >
        <Icon name="x" className="h-4 w-4" />
      </button>
      <StampDetail book={book} stampId={stampId} />
    </aside>
  )
}

// ── The spread ───────────────────────────────────────────────────────────────

export function BookSpread({
  book,
  spread,
  position,
  at,
  total,
  turn,
  current,
  onTurn,
  onChapter,
  onCloseSlip,
}: BookSpreadProps) {
  const t = useTranslations("pasaporte")
  const { layout, phone, issued } = book
  const onCover = spread.chapter === "cover"
  const onBack = spread.chapter === "back"
  const closed = onCover || onBack

  const behind = at
  const ahead = total - 1 - at

  // Which leaves are drawn. Phone: the position's single leaf. Desk: the spread's two (a cover
  // has only a right one, the back cover only a left one).
  const left = phone ? null : spread.left
  const right = phone ? null : spread.right
  const solo = phone ? (position.leaves[0] ?? null) : null

  const stampId = book.selection.stamp
  const stampOn = !phone && !!stampId && [spread.left, spread.right].some((l) => l?.kind === "visados")
  const stampInLeft = !!stampId && !!spread.left && leafIds(spread.left).includes(stampId)

  return (
    <div
      className={cn(
        "relative z-[1] grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center ps-uv-desk",
        layout.scrolls && "overflow-y-auto overflow-x-hidden overscroll-contain [place-items:safe_center]",
      )}
    >
      {/* Lamp banner: shown only under the lamp. */}
      <div className="ps-uv-only pointer-events-none absolute left-1/2 top-3.5 z-[4] -translate-x-1/2">
        <p
          className="flex items-center gap-2 whitespace-nowrap rounded-full border border-[rgba(143,240,208,.5)] bg-[rgba(10,40,40,.85)] px-3.5 py-1 font-ps-mono text-xs font-medium text-[#8ff0d0]"
        >
          <Icon name="lamp" className="h-3.5 w-3.5" />
          {t("lamp.banner")}
        </p>
      </div>

      <div
        style={{ transform: `scale(${layout.scale})` }}
        className={cn(
          "relative flex items-center gap-[22px]",
          phone && "flex-col gap-3.5",
          layout.scrolls && "my-2.5",
        )}
      >
        {/* The book */}
        <div
          className={cn(
            "relative flex h-[var(--ps-ph)] flex-none [perspective:2200px]",
            phone || closed ? "w-[var(--ps-pw)]" : "w-[calc(var(--ps-pw)*2)]",
            !phone && "mr-[calc(var(--ps-tab)+14px)]",
          )}
        >
          {/* The cover board under the pages. */}
          <div
            aria-hidden="true"
            className="absolute -inset-x-2 -inset-y-1.5 rounded-[9px] border border-ps-gild/35 bg-ps-navy-deep shadow-[0_28px_60px_rgba(0,0,0,.55),inset_0_2px_0_rgba(255,255,255,.05)]"
          />

          {/* Left leaf, or the back cover. */}
          {left && (
            <div key={`l${at}`} className={cn("relative z-[1] flex-none rounded-l-[3px]", STACK_L[steps(behind)])}>
              <Leaf leaf={left} facing={right} side={onBack ? "solo" : "l"} book={book} />
            </div>
          )}

          {/* Right leaf, or the front cover. */}
          {right && (
            <div key={`r${at}`} className={cn("relative z-[1] flex-none rounded-r-[3px]", STACK_R[steps(ahead)])}>
              <Leaf leaf={right} facing={left} side={onCover ? "solo" : "r"} book={book} />
            </div>
          )}

          {/* Phone: one leaf at a time. */}
          {solo && (
            <div key={`s${at}`} className={cn("relative z-[1] flex-none rounded-[3px]", STACK_R[3])}>
              <Leaf leaf={solo} facing={null} side="solo" book={book} />
            </div>
          )}

          {!phone && issued && <EdgeTabs current={current} onChapter={onChapter} />}

          {/* Corner handles: drag or click to turn. Decorative for assistive tech (the bar and the
              keyboard turn pages). */}
          {!phone && issued && at < total - 1 && (
            <div
              aria-hidden="true"
              onPointerDown={(e) => dragCorner(e, 1, () => onTurn("next"))}
              className={cn(
                "ps-peel ps-peel-next absolute bottom-0 right-0 z-[12] h-16 w-16 cursor-grab group-data-[mode=compact]/book:h-11 group-data-[mode=compact]/book:w-11",
                onCover && "ps-peel-cover",
              )}
            />
          )}
          {!phone && at > 0 && (
            <div
              aria-hidden="true"
              onPointerDown={(e) => dragCorner(e, -1, () => onTurn("prev"))}
              className="ps-peel ps-peel-prev absolute bottom-0 left-0 z-[12] h-16 w-16 cursor-grab group-data-[mode=compact]/book:h-11 group-data-[mode=compact]/book:w-11"
            />
          )}

          {/* The turn: a leaf swinging about the spine, 620 ms. Absent when motion is reduced. */}
          {turn && (
            <div
              key={turn.n}
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-0 z-20 h-[var(--ps-ph)] w-[var(--ps-pw)] shadow-[0_0_30px_rgba(40,25,5,.35)]",
                turn.dir === "next"
                  ? "animate-ps-turn-next motion-reduce:animate-none origin-left bg-[linear-gradient(90deg,#e4d9c2,#f4ecdc_30%,#efe6d6)]"
                  : "animate-ps-turn-prev motion-reduce:animate-none origin-right bg-[linear-gradient(270deg,#e4d9c2,#f4ecdc_30%,#efe6d6)]",
                turn.dir === "next" && !phone && !closed ? "left-[var(--ps-pw)]" : "left-0",
              )}
            />
          )}

          {/* A stamp's slip, lying on the page opposite the stamp. */}
          {stampOn && stampId && (
            <StampSlip
              key="slip"
              book={book}
              stampId={stampId}
              over={stampInLeft ? "right" : "left"}
              onClose={onCloseSlip}
            />
          )}
        </div>

        {/* The slip beside the closed cover: next steps, the error, the loading line, no passport. */}
        {onCover && <CoverSlipView book={book} />}
      </div>
    </div>
  )
}
