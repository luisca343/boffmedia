"use client"

// Every dialog of the book, in one place, all on the ModalShell skins of `ui/Modal.tsx`
// (portal, Escape, Tab trap, focus restore come from the shell):
//
//   Menu           settings and shortcuts, anchored above the bar (desk modes)
//   ChaptersSheet  the phone's chapter list + the same settings
//   FichaSheet     a ficha, on a phone
//   MonSheet       a team member's ficha, on a phone
//   StampSheet     a stamp's slip, on a phone
//
// `StampDetail` (the slip's content) is exported so the desktop's inline aside can reuse it.
// The replay dialog is `ReplayModal`, opened by `PassportBook`; while it is open over a sheet,
// `replayOpen` stops the sheet's own Escape so one press closes only the topmost.

import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { usePassportStore, useReducedMotion } from "../_stores/usePassportStore"
import { CHAPTERS } from "../_utils/chapters"
import { docDate } from "../_utils/dates"
import { chapterOfAchievement } from "../_utils/medals"
import type { LayoutMode } from "../_utils/layout"
import { FichaMonView, FichaView, type BookApi, type FichaChapter } from "./Leaf"
import { Button, Icon, Menu, Sheet } from "./ui"

export type PanelKind = "chapters" | "ficha" | "mon" | "stamp"

// ── Shared pieces ────────────────────────────────────────────────────────────

/** «Reducir movimiento»: the one persisted preference. Reads and writes the store. */
function MotionSwitch() {
  const t = useTranslations("pasaporte")
  const reduced = useReducedMotion()
  const setMotion = usePassportStore((s) => s.setMotion)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={reduced}
      onClick={() => setMotion(reduced ? "on" : "off")}
      className="flex min-h-10 w-full items-center justify-between gap-2.5 rounded-lg px-2 text-left font-semibold hover:bg-ps-ink/[.08]"
    >
      <span>{t("menu.reduceMotion")}</span>
      <i
        aria-hidden="true"
        className={cn(
          "relative h-[22px] w-[38px] flex-none rounded-full transition-colors duration-150",
          "after:absolute after:left-[3px] after:top-[3px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform after:duration-150 after:content-['']",
          reduced ? "bg-ps-ok after:translate-x-4" : "bg-ps-ink/30",
        )}
      />
    </button>
  )
}

function MenuItem({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left font-semibold hover:bg-ps-ink/[.08]"
    >
      <Icon name="cover" className="h-[1.0625rem] w-[1.0625rem]" />
      {children}
    </button>
  )
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="rounded-[5px] border border-ps-ink/40 bg-white px-1.5 py-0.5 font-ps-mono text-[0.6875rem] font-semibold text-ps-ink">
      {children}
    </kbd>
  )
}

function KeyLegend() {
  const t = useTranslations("pasaporte")
  const rows: { label: string; keys: string[] }[] = [
    { label: t("menu.keys.turn"), keys: ["←", "→"] },
    { label: t("menu.keys.chapter"), keys: ["1", t("menu.keys.to"), "9"] },
    { label: t("menu.keys.ends"), keys: [t("menu.keys.home"), t("menu.keys.end")] },
    { label: t("menu.keys.lamp"), keys: ["I"] },
    { label: t("menu.keys.close"), keys: ["Esc"] },
  ]
  return (
    <div className="mt-2 border-t border-ps-ink/22 pt-2.5">
      <p className="mb-1.5 px-2 font-ps-mono text-[0.6875rem] font-medium uppercase tracking-[.1em] text-ps-ink-soft">
        {t("menu.keys.title")}
      </p>
      <dl className="grid gap-1 px-2 text-[0.78125rem]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-2">
            <dt>{row.label}</dt>
            <dd className="flex items-center gap-1">
              {row.keys.map((k, i) =>
                // «1 a 9»: the middle word is text, not a key.
                row.keys.length === 3 && i === 1 ? (
                  <span key={i} className="text-ps-ink-soft">
                    {k}
                  </span>
                ) : (
                  <Kbd key={i}>{k}</Kbd>
                ),
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// ── The stamp slip ───────────────────────────────────────────────────────────

/**
 * What a stamp says about itself: place, kind, date, where it came from, and — when it came
 * from an achievement — a way to its ficha. Used by the desktop aside and by `StampSheet`.
 */
export function StampDetail({
  book,
  stampId,
}: {
  book: BookApi
  stampId: string
}) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const stamp = book.stamps.find((s) => s.id === stampId)
  if (!stamp) return null

  const achievement = stamp.ref ? book.achievements.get(stamp.ref) : undefined
  const place = achievement?.name ?? stamp.place

  return (
    <div className="grid gap-1">
      <p className="font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft">{stamp.sub}</p>
      <h2 className="font-ps-ceremony text-[1.3125rem] leading-[1.1]">{place}</h2>
      <p className="ps-num font-ps-mono text-xs text-ps-ink-soft">{docDate(stamp.date, locale)}</p>
      <p className="my-2 text-[0.8125rem] leading-snug text-ps-ink-soft">
        {stamp.kind === "viaje"
          ? t("bitacora.slip.originTaxi", { fare: stamp.fare ?? 0 })
          : t("bitacora.slip.originLogro")}
      </p>
      {stamp.ref && achievement && (
        <Button
          variant="paper"
          className="justify-self-start"
          onClick={() => book.go.ficha(stamp.ref!, chapterOfAchievement(achievement))}
        >
          {t("bitacora.slip.openFicha")}
          <Icon name="arrow" className="h-4 w-4" />
        </Button>
      )}
    </div>
  )
}

// ── The overlays ─────────────────────────────────────────────────────────────

export interface BookOverlaysProps {
  book: BookApi
  mode: LayoutMode
  /** The settings menu (desk modes). */
  menu: boolean
  /** The open sheet, if any (phone). */
  panel: PanelKind | null
  /** The ficha a `ficha` sheet shows: the chapter the book is open on and the item picked in it. */
  ficha: { id: string | null; chapter: FichaChapter } | null
  /** The replay dialog is open over this: sheets must not answer Escape. */
  replayOpen: boolean
  onCloseMenu: () => void
  onClosePanel: () => void
  onCover: () => void
  onBack: () => void
  onChapter: (key: (typeof CHAPTERS)[number]["key"]) => void
}

export function BookOverlays({
  book,
  mode,
  menu,
  panel,
  ficha,
  replayOpen,
  onCloseMenu,
  onClosePanel,
  onCover,
  onBack,
  onChapter,
}: BookOverlaysProps) {
  const t = useTranslations("pasaporte")
  const closeOnEscape = !replayOpen

  return (
    <>
      {menu && (
        <Menu label={t("menu.title")} mode={mode} onClose={onCloseMenu}>
          <MotionSwitch />
          <MenuItem onClick={onCover}>{t("menu.goCover")}</MenuItem>
          <MenuItem onClick={onBack}>{t("menu.goBack")}</MenuItem>
          <KeyLegend />
        </Menu>
      )}

      {panel === "chapters" && (
        <Sheet label={t("bar.chapters")} title={t("bar.chapters")} onClose={onClosePanel} closeOnEscape={closeOnEscape}>
          <ol>
            {CHAPTERS.map((c) => (
              <li key={c.key}>
                <button
                  type="button"
                  onClick={() => onChapter(c.key)}
                  className="flex min-h-11 w-full items-center gap-3.5 rounded-lg px-1.5 py-2.5 text-left hover:bg-ps-ink/[.08]"
                >
                  <span aria-hidden="true" className={cn("h-[18px] w-1 flex-none rounded-sm", c.seg)} />
                  <span className="ps-num w-5 flex-none font-ps-display text-[0.6875rem] font-bold text-ps-ink-soft">{c.no}</span>
                  <span className="font-ps-ceremony text-[1.0625rem]">{t(`chapters.${c.key}`)}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-2.5 border-t border-ps-ink/22 pt-2.5">
            <MotionSwitch />
            <MenuItem onClick={onCover}>{t("menu.goCover")}</MenuItem>
          </div>
        </Sheet>
      )}

      {panel === "ficha" && ficha && (
        <Sheet label={t("sheets.ficha")} eyebrow={t("sheets.ficha")} onClose={onClosePanel} closeOnEscape={closeOnEscape}>
          <FichaView id={ficha.id} chapter={ficha.chapter} book={book} />
        </Sheet>
      )}

      {panel === "mon" && (
        <Sheet label={t("sheets.mon")} eyebrow={t("sheets.monEyebrow")} onClose={onClosePanel} closeOnEscape={closeOnEscape}>
          <FichaMonView index={book.selection.mon} book={book} />
        </Sheet>
      )}

      {panel === "stamp" && book.selection.stamp && (
        <Sheet label={t("sheets.stamp")} eyebrow={t("sheets.stamp")} onClose={onClosePanel} closeOnEscape={closeOnEscape}>
          <StampDetail book={book} stampId={book.selection.stamp} />
        </Sheet>
      )}
    </>
  )
}
