"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { CAPTION, Icon, type IconName, Spinner, type Tone } from "@boffmedia/ui"
import { AvPill } from "./av-kit"

export interface AvNavItem {
  id: string
  label: string
  icon: IconName
  badge?: React.ReactNode
}

export interface AvNavGroup {
  label: string
  items: AvNavItem[]
}

interface AvShellProps {
  nav: AvNavGroup[]
  section: string
  onNavigate: (id: string) => void
  children: React.ReactNode
  loading?: boolean
  /** Drops the reading-measure cap and hands the section the full viewport
   *  height, for app-like sections (Packs) rather than document-like ones. */
  fluid?: boolean
}

/* Which database am I about to mutate? NEXT_PUBLIC_* is inlined at build time,
 * so this resolves per-deploy, not per-request. Unset falls back to NODE_ENV,
 * which can only ever tell development from "some build" — set NEXT_PUBLIC_ENV
 * explicitly on staging or staging will label itself PROD. */
type AdminEnv = "production" | "staging" | "development"

const ENVS: readonly AdminEnv[] = ["production", "staging", "development"]

/* Validated, not cast: an empty or misspelt NEXT_PUBLIC_ENV would sail past a
 * `??` and land on a missing message key, which throws — a typo in a CI secret
 * must not be able to blank the admin console. */
const raw = process.env.NEXT_PUBLIC_ENV
const ENV: AdminEnv = ENVS.includes(raw as AdminEnv)
  ? (raw as AdminEnv)
  : process.env.NODE_ENV === "production"
    ? "production"
    : "development"

/* Tone tracks blast radius, not novelty: prod is the one where a mistake is
 * permanent, so it is the one that stays coloured. */
const ENV_TONE: Record<AdminEnv, Tone> = {
  production: "bad",
  staging: "warn",
  development: "neutral",
}

export function AvShell({ nav, section, onNavigate, children, loading, fluid }: AvShellProps) {
  const t = useTranslations("admin.shell")

  return (
    <div className="grid h-full [grid-template-columns:1fr] md:[grid-template-columns:15.25rem_minmax(0,1fr)] bg-base">
      {/* Desktop rail */}
      {/* The site Navbar is sticky at top 0, so all shell chrome pins below it
          (var(--nav-h)); the rail gets a viewport-bounded height and scrolls
          internally instead of scrolling away with the document. */}
      <aside className="hidden md:flex sticky top-[var(--nav-h)] self-start h-[calc(100dvh_-_var(--nav-h))] overflow-y-auto flex-col border-r border-solid border-line bg-base-2 pb-6 bm-scroll">
        {/* Wordmark only. The site Navbar right above already carries the brand
            lockup, and accent is reserved for the active item — a filled accent
            mark here would out-shout the one thing in the rail that means
            something. The border-b is load-bearing: it is the scroll edge for
            the internally-scrolling rail. */}
        <div className="sticky top-0 z-section flex items-center justify-between gap-3 pt-[1.125rem] pb-[1.25rem] px-5 border-b border-solid border-line bg-base-2">
          <span className="font-display text-20 font-extrabold italic leading-none uppercase tracking-text text-txt-dim">
            {t("brand")}
          </span>
          <AvPill tone={ENV_TONE[ENV]}>{t(`env.${ENV}`)}</AvPill>
        </div>

        <nav className="pt-[0.875rem]">
          {nav.map((group) => (
            <div key={group.label} className="pt-[0.875rem] px-3 first:pt-0">
              <span className={cn(CAPTION, "block px-2 pb-2 tracking-spread text-txt-dim")}>
                {group.label}
              </span>
              {group.items.map(({ id, label, icon, badge }) => {
                const on = id === section
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={on ? "page" : undefined}
                    onClick={() => onNavigate(id)}
                    className={cn(
                      "focus-inset flex items-center gap-[0.6875rem] w-full py-[0.5625rem] px-2.5 mb-px text-left font-body text-14 font-semibold leading-none",
                      "border-l-[3px] border-solid transition-[color,background,border-color] duration-fast",
                      on
                        ? "text-txt bg-panel border-l-accent"
                        : "text-txt-muted border-l-transparent hover:text-txt hover:bg-panel",
                    )}
                  >
                    <Icon name={icon} size={17} className={cn("shrink-0", on ? "text-accent" : "text-txt-dim")} />
                    <span className="flex-1 min-w-0 truncate">{label}</span>
                    {badge && <span className={cn(CAPTION, "text-accent")}>{badge}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* h-full, not h-screen: the parent layout already sizes the section
          to fill the viewport minus the Navbar. h-screen would overflow. */}
      <div className={cn("min-w-0", fluid && "flex h-full min-h-0 flex-col overflow-hidden")}>
        {/* Mobile section tabs. Grouped, not flattened: the desktop rail's group
            headers are the only thing that disambiguates "Config" (manga) from
            "Releases" (app), so the strip carries them too rather than dumping
            13 unlabelled chips into one scroller. */}
        <div className="md:hidden flex items-center gap-1 overflow-x-auto py-2.5 px-4 border-b border-solid border-line bg-base-2 sticky top-[var(--nav-h)] z-sticky [scrollbar-width:none]">
          {nav.map((group, gi) => (
            <React.Fragment key={group.label}>
              {gi > 0 && <span aria-hidden className="self-stretch w-px mx-1.5 bg-line shrink-0" />}
              <span className={cn(CAPTION, "tracking-spread text-txt-dim whitespace-nowrap shrink-0 pr-0.5")}>
                {group.label}
              </span>
              {group.items.map(({ id, label, icon }) => {
                const on = id === section
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={on ? "page" : undefined}
                    onClick={() => onNavigate(id)}
                    className={cn(
                      "focus-edge inline-flex items-center gap-1.5 py-2 px-3 whitespace-nowrap font-mono text-12 font-semibold leading-none uppercase tracking-display border border-solid shrink-0",
                      on ? "text-accent border-accent-line bg-accent-soft" : "text-txt-muted border-line",
                    )}
                  >
                    <Icon name={icon} size={13} />
                    {label}
                  </button>
                )
              })}
            </React.Fragment>
          ))}
        </div>

        <div
          className={cn(
            "p-[1.625rem] max-md:p-[18px_16px]",
            // min-h-0 is what lets a fluid child actually scroll inside the
            // column instead of stretching it past the viewport. Every section
            // spans the full column width now — no reading-measure cap.
            fluid && "flex min-h-0 flex-1 flex-col",
          )}
        >
          {loading ? (
            <div className="flex items-center justify-center min-h-[60vh]">
              <Spinner size={30} className="text-accent" />
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  )
}
