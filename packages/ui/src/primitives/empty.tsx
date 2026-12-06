import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { Button } from "./button"
import { Icon, type IconName } from "./icon"
import { Spinner } from "./spinner"

/** How much room the state is given — pick by the CONTAINER, not the content.
 *  page    the whole view is this state (a list page with nothing in it)
 *  panel   one panel, tab, drawer or card is this state; the page around it
 *          still has other content, so the state must not out-shout it
 *  inline  a row-sized note inside a list or table */
export type StateSize = "page" | "panel" | "inline"

/** The element the state's title is. Default `h2`; a whole-page state is the
 *  page's `h1`, and one inside a section that already has a heading is an `h3`
 *  (or a `p` when it should not appear in the heading outline at all). */
export type StateTitleAs = "h1" | "h2" | "h3" | "p"

const FRAME: Record<StateSize, { wrap: string; icon: number; title: string; description: string; actions: string }> = {
  page: {
    wrap: "py-[5.625rem] px-6",
    icon: 40,
    title: "text-44/[0.92] mt-3 mb-[0.625rem]",
    description: "max-w-[52ch] mb-[1.625rem]",
    actions: "gap-[0.875rem]",
  },
  panel: {
    wrap: "py-10 px-5",
    icon: 28,
    title: "text-24/[0.95] mt-1 mb-2",
    description: "max-w-[44ch] mb-5 text-13 leading-[1.5]",
    actions: "gap-2.5",
  },
  inline: {
    wrap: "py-5 px-4",
    icon: 20,
    title: "text-16/none mb-1.5",
    description: "max-w-[52ch] mb-3 text-13 leading-[1.45]",
    actions: "gap-2",
  },
}

/** The shared frame of the three states, so empty, error and loading are the
 *  same shape and a view swapping between them does not jump. Not exported:
 *  callers pick the state by its component, not by a tone flag. */
function StateFrame({
  size = "page",
  role,
  busy,
  glyph,
  title,
  titleAs: Title = "h2",
  description,
  children,
  className,
}: {
  size?: StateSize
  titleAs?: StateTitleAs
  role?: "alert" | "status"
  busy?: boolean
  glyph: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  const f = FRAME[size] ?? FRAME.page
  return (
    <div role={role} aria-busy={busy || undefined} className={cn("text-center", f.wrap, className)}>
      <span className="mx-auto mb-[1.125rem] grid place-items-center" style={{ minHeight: f.icon }}>
        {glyph}
      </span>
      <Title className={cn("font-display font-extrabold italic uppercase tracking-snug", f.title)}>{title}</Title>
      {description && <p className={cn("text-txt-muted mx-auto text-pretty", f.description)}>{description}</p>}
      {children && <div className={cn("flex justify-center flex-wrap", f.actions)}>{children}</div>}
    </div>
  )
}

export interface EmptyProps {
  icon?: IconName
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  /** Default `page`. Inside a panel, tab or drawer use `panel`. */
  size?: StateSize
  /** Default `h2`. */
  titleAs?: StateTitleAs
  className?: string
}

/** Nothing here yet — a real, successful, empty result. Not for a failed load:
 *  that is `ErrorState`, because "no events" and "events did not load" ask the
 *  person to do different things. */
export function Empty({ icon = "info", title, description, children, size = "page", titleAs, className }: EmptyProps) {
  const f = FRAME[size] ?? FRAME.page
  return (
    <StateFrame
      size={size}
      glyph={<Icon name={icon} size={f.icon} className="text-txt-dim" />}
      title={title}
      titleAs={titleAs}
      description={description}
      className={className}
    >
      {children}
    </StateFrame>
  )
}

export interface ErrorStateProps {
  /** What failed, in the product's nouns: "No se han podido cargar los torneos".
   *  Defaults to a generic "couldn't load" — pass a real one when you can. */
  title?: React.ReactNode
  /** Why, if known, and what to do next. A raw `error.message` is acceptable
   *  only when it is written for people. */
  description?: React.ReactNode
  /** Renders the standard retry button. Omit when retrying cannot help. */
  onRetry?: () => void
  /** Shows the retry button as busy while a retry is in flight. */
  retrying?: boolean
  icon?: IconName
  /** Extra actions after Retry (a link home, a support link). */
  children?: React.ReactNode
  size?: StateSize
  /** Default `h2`. */
  titleAs?: StateTitleAs
  className?: string
}

/** A load or action that failed. Announced (`role="alert"`), marked with the
 *  error colour on the glyph only — the headline stays in the text colour so
 *  the state reads as a message, not an alarm. */
export function ErrorState({
  title,
  description,
  onRetry,
  retrying,
  icon = "alert",
  children,
  size = "page",
  titleAs,
  className,
}: ErrorStateProps) {
  const t = useT()
  const f = FRAME[size] ?? FRAME.page
  return (
    <StateFrame
      size={size}
      role="alert"
      glyph={<Icon name={icon} size={f.icon} className="text-bad" />}
      title={title ?? t("errorTitle")}
      titleAs={titleAs}
      description={description ?? (title == null ? t("errorLead") : undefined)}
      className={className}
    >
      {onRetry && (
        <Button icon="refresh" size={size === "page" ? "md" : "sm"} loading={retrying} onClick={onRetry}>
          {t("retry")}
        </Button>
      )}
      {children}
    </StateFrame>
  )
}

export interface LoadingStateProps {
  /** What is loading: "Cargando packs". Defaults to the generic "Cargando". */
  title?: React.ReactNode
  description?: React.ReactNode
  size?: StateSize
  /** Default `h2`. */
  titleAs?: StateTitleAs
  className?: string
}

/** A whole view or panel that has nothing to show until a load finishes. Prefer
 *  a skeleton of the real layout (`SkeletonList`, `SkeletonCards`) when the
 *  shape of the result is known — it does not jump when the data lands. This is
 *  for when it is not. */
export function LoadingState({ title, description, size = "page", titleAs, className }: LoadingStateProps) {
  const t = useT()
  const f = FRAME[size] ?? FRAME.page
  return (
    <StateFrame
      size={size}
      role="status"
      busy
      glyph={<Spinner size={Math.round(f.icon * 0.7)} aria-hidden="true" className="text-accent" />}
      title={title ?? t("loading")}
      titleAs={titleAs}
      description={description}
      className={className}
    />
  )
}
