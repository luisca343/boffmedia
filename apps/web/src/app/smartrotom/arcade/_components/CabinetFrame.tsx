"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { GameAccent } from "../_data/games"
import { Button, Icon, Tag, type TagVariant } from "./ui"

export interface CabinetFrameProps {
  /** Marquee name of the machine. */
  title: string
  accent?: GameAccent
  /** Where the back button goes; Hoy by default. */
  backHref?: string
  onHelp?: () => void
  onReset?: () => void
  /**
   * What the side panel shows about the run. `tag` is the short chip in the
   * marquee (Resuelto, En curso…); `body` is the readout in the aside. Marks and
   * bests are not part of it: the arcade keeps none.
   */
  status?: { tag?: { label: string; tone?: TagVariant }; body?: ReactNode }
  /** The player's buttons for this game, on the control deck under the screen. */
  controls?: ReactNode
  /** The short rules in the aside. The long version stays in the Ayuda dialog. */
  rules?: ReactNode
  /**
   * Clip the screen to its rounded glass. On by default. Turn it OFF when
   * something inside has to overflow it (Squirdle's autocomplete).
   */
  clip?: boolean
  children: ReactNode
}

// The accent sets one custom property, --ar-c (an rgb triplet), the same way
// CabinetCard does, and everything on the frame reads it. Five literal entries.
const ACCENT: Record<GameAccent, string> = {
  cyan: "[--ar-c:var(--ar-cyan)]",
  magenta: "[--ar-c:var(--ar-magenta-2)]",
  violet: "[--ar-c:var(--ar-violet-2)]",
  amber: "[--ar-c:var(--ar-amber)]",
  lime: "[--ar-c:var(--ar-lime)]",
}

/**
 * The cabinet every game is played in: a lit marquee with the way back, a CRT
 * screen in a bezel, a control deck under it and a side panel with the run's
 * status and the rules. From 1100px the side panel is 300px, from 640px 230px,
 * and under 640px it stacks below the machine.
 *
 * The page background belongs to `ArcadeShell`; the frame never paints one.
 */
export function CabinetFrame({
  title,
  accent = "cyan",
  backHref = "/smartrotom/arcade",
  onHelp,
  onReset,
  status,
  controls,
  rules,
  clip = true,
  children,
}: CabinetFrameProps) {
  const t = useTranslations("arcade")
  const hasAside = Boolean(status?.body || rules)

  return (
    <section aria-label={title} className={cn("mx-auto w-full max-w-[75rem]", ACCENT[accent])}>
      <header className="flex items-center gap-2 rounded-t-xl border-2 border-b-0 border-[rgb(var(--ar-c))] bg-[#12072e] px-2.5 py-1.5 shadow-[inset_0_0_14px_rgb(var(--ar-c)/.3)]">
        <Button
          variant="neutral"
          size="sm"
          href={backHref}
          aria-label={t("cabinet.backAria")}
          icon={<Icon.Chevron s={12} dir="left" />}
          className="shrink-0 bg-black/40"
        >
          {t("cabinet.back")}
        </Button>
        <h1 className="m-0 min-w-0 flex-1 truncate text-center font-ar-display text-[0.8125rem] font-normal leading-relaxed text-[rgb(var(--ar-c))] [text-shadow:0_0_10px_rgb(var(--ar-c))] sm:text-left">
          {title}
        </h1>
        {status?.tag && (
          <Tag variant={status.tag.tone ?? "neutral"} className="hidden shrink-0 sm:inline-flex">
            {status.tag.label}
          </Tag>
        )}
        {onHelp && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onHelp}
            icon={<Icon.Info s={12} />}
            aria-label={t("cabinet.help")}
            className="shrink-0 max-sm:w-8 max-sm:px-0"
          >
            <span className="max-sm:sr-only">{t("cabinet.help")}</span>
          </Button>
        )}
        {onReset && (
          <Button
            variant="neutral"
            size="sm"
            onClick={onReset}
            icon={<Icon.Reset s={12} />}
            aria-label={t("cabinet.reset")}
            className="shrink-0 max-sm:w-8 max-sm:px-0"
          >
            <span className="max-sm:sr-only">{t("cabinet.reset")}</span>
          </Button>
        )}
      </header>

      <div
        className={cn(
          "ar-bezel grid gap-3 rounded-b-xl p-2 sm:p-3",
          hasAside
            ? "grid-cols-1 sm:grid-cols-[minmax(0,1fr)_14.375rem] min-[1100px]:grid-cols-[minmax(0,1fr)_18.75rem]"
            : "grid-cols-1",
        )}
      >
        <div className="flex min-w-0 flex-col gap-3">
          <div
            className={cn(
              "ar-crt rounded-[14px/10px] p-3 sm:p-4 [&::before]:rounded-[inherit]",
              "shadow-[inset_0_0_26px_#000,0_0_22px_rgb(var(--ar-c)/.3)]",
              !clip && "overflow-visible",
            )}
          >
            <div className="relative z-[3]">{children}</div>
          </div>

          {controls && (
            <div className="ar-cpanel flex flex-wrap items-center justify-center gap-2 rounded-lg p-2.5">
              {controls}
            </div>
          )}
        </div>

        {hasAside && (
          <aside className="flex min-w-0 flex-col gap-4">
            {status?.body && (
              <section aria-label={t("cabinet.status")} className="flex flex-col gap-2">
                <h2 className="m-0 font-ar-display text-[0.6875rem] font-normal uppercase tracking-[0.18em] text-[rgb(var(--ar-c))]">
                  {t("cabinet.status")}
                </h2>
                {status.body}
              </section>
            )}
            {rules && (
              <section aria-label={t("cabinet.rules")} className="flex flex-col gap-2">
                <h2 className="m-0 font-ar-display text-[0.6875rem] font-normal uppercase tracking-[0.18em] text-ar-ink-dim">
                  {t("cabinet.rules")}
                </h2>
                {rules}
              </section>
            )}
          </aside>
        )}
      </div>
    </section>
  )
}

/** The short rules for the aside: three lines, never the whole manual. */
export function CabinetRules({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 font-ar text-[0.8125rem] leading-snug text-ar-ink-dim">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span aria-hidden className="text-[rgb(var(--ar-c))]">
            ▸
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}
