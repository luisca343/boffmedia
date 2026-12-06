import * as React from "react"
import { cn } from "../cn"
import { getLink } from "../i18n"
import { Icon, type IconName } from "./icon"

/**
 * The display voice — heavy italic condensed uppercase, with `<em>` rendered as
 * an accent outline. apps/web also applies this to bare `h1/h2/h3` through a
 * `:where([data-ds="boffmedia"])` base rule, but that rule lives in the HOST's
 * Tailwind config: a package that relied on it would render flat, roman text in
 * apps/desktop. So the classes are spelled out here, and this constant is the
 * single definition every host shares.
 */
export const DISPLAY_VOICE = cn(
  "font-display font-extrabold italic uppercase leading-[0.92] tracking-snug",
  "[&_em]:italic [&_em]:text-transparent [&_em]:[-webkit-text-stroke:1.6px_var(--accent)]",
)

export interface ToolHeaderProps {
  /** Bar density only. `false` for a bar that sits at the top of a fixed-height
   *  (viewport-layout) tool: nothing scrolls under it, and a sticky offset would
   *  push it below `--tool-sticky-top` instead. Default `true`. */
  sticky?: boolean
  /**
   * Which one you want follows from the SURFACE, not from the header:
   *
   * - A surface that OWNS THE VIEWPORT (panes, internal scroll regions,
   *   controls that must stay put while the content moves) is an App, and an
   *   App carries no title at all. Its name lives in the chrome around it —
   *   ToolShell's rail. Use a bare `ToolStrip` for its controls, and reach for
   *   `density="bar"` only when the tool is a frame in its own right, with no
   *   rail to inherit from (the schematic tools, TcgpApp).
   * - A surface that FLOWS IN THE DOCUMENT — a list you scroll to the end of —
   *   is an Index, and it names itself: `density="page"`.
   * - Nothing names itself twice. Inside a surface that already carries a name,
   *   an inner view never adds a second header; the tab row is the label.
   *
   * Carrying persistent controls does NOT on its own make something a bar — an
   * Index has a `ToolBar` under its title and is still a page. Owning the
   * viewport is the test.
   */
  /**
   * Tools use `bar`. A `page` header is a poster (150px) and is for genuine
   * landing or index pages only.
   */
  density?: "page" | "bar"
  /**
   * @deprecated Headers never render a seal any more. Ignored in both densities;
   * the title is the label. Kept so existing call sites keep compiling.
   */
  icon?: IconName
  /** Domain accent (any CSS colour expression, e.g. `var(--mh-bright)`). In `bar`
   *  it re-points the bar's accent tokens, so the tab underline, the primary
   *  button and the focus ring all take the game's colour. */
  hue?: string
  /** Bar only: colour custom properties (`--tool-bar-bg`, `--tool-bar-sub-bg`,
   *  `--tool-bar-line`) passed straight to the `ToolStrip`. Colour only; geometry
   *  is not skinnable. */
  skin?: React.CSSProperties
  /** Bar only: the tool's view switch (tabs, segmented control). It sits INLINE
   *  in the title row and wraps onto a second row only when it does not fit. */
  tabs?: React.ReactNode
  /** Bar only: selectors that scope the view (e.g. a Reglamento select). Sits
   *  after the flexible gap, before the actions, with a hairline between. */
  context?: React.ReactNode
  /** The title. Wrap a word in `<em>` to get the accent outline treatment (page). */
  title: React.ReactNode
  /** Page: one-line lead. Bar: a sentence-case muted line, truncated, hidden below sm. */
  description?: React.ReactNode
  /** Metric slot — a row of `<StatChip>`s (page) or muted count text (bar). */
  meta?: React.ReactNode
  /** Trailing controls. Use `ToolActions` / `ToolHeaderButton`. */
  actions?: React.ReactNode
  /** Heading level of the title. `h1` by default; downgrade where the page already
   *  has an `h1` (e.g. a hero). */
  titleAs?: "h1" | "h2" | "h3" | "p" | "div"
  className?: string
}

/**
 * ONE bar height for the whole system, published as a token rather than spelled
 * as a number at each call site. Mirrors `--tool-bar-h` in
 * packages/tailwind-config/base.css (`3.25rem`).
 *
 * It is a token because layouts have to offset against it: a roster column that
 * sticks below the bar subtracts its height, and a literal there drifts silently
 * the next time the height changes. Anything that needs the bar's height reads
 * `var(--tool-bar-h)`.
 *
 * 52px: one row of 32px controls with 10px of air above and below. A title over
 * its description fits in the same 52px, so the bar never needs a second row to
 * carry its own name.
 */
export const TOOL_BAR_H = "52px"

const STRIP_GUTTER = "px-[var(--tool-pad,clamp(14px,2vw,32px))]"

/**
 * A themed tool (Mewgenics, and anything like it later) needs its bar to be the
 * SAME OBJECT as every other bar — same height, gutter, sticky offset, row
 * structure — while looking like itself. So the three surface colours are
 * tokens with the system palette as the fallback, and a skin sets them on the
 * `ToolStrip`.
 *
 * Colour only, deliberately. A skin cannot reach height, padding or gutter
 * through these, which is what separates "own skin" from the `className`
 * free-for-all that produced four heights in the first place.
 */
const STRIP_BG = "bg-[var(--tool-bar-bg,var(--bg))]"
const STRIP_SUB_BG = "bg-[var(--tool-bar-sub-bg,var(--bg-2))]"
const STRIP_LINE = "border-[var(--tool-bar-line,var(--line))]"

/** One row of a strip. Not exported: a row only ever exists inside a
 *  `ToolStrip`, which owns the sticky context, the border and the background. */
function StripRow({ surface = "base", children }: { surface?: "base" | "recessed"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3",
        STRIP_GUTTER,
        surface === "recessed"
          ? cn("border-t border-solid py-2", STRIP_LINE, STRIP_SUB_BG)
          : "min-h-[var(--tool-bar-h,3.25rem)] py-2",
      )}
    >
      {children}
    </div>
  )
}

export interface ToolStripProps {
  /** Second row, under the title row: this tool's tabs, or its filter set.
   *
   *  It is a SLOT rather than something a caller assembles because of a trap
   *  that is invisible until it bites: a sticky child inside a sticky parent
   *  resolves against the parent, not the viewport, so a hand-built two-row bar
   *  scrolls its second row out from under its first. This component owns the
   *  one sticky context and both rows run static inside it. */
  secondRow?: React.ReactNode
  /** Off for a bar that is not the top of a scrolling region — a tool whose own
   *  body scrolls, or a strip inside an already-sticky shell. */
  sticky?: boolean
  /** `base` is the primary bar. `recessed` makes the whole strip the recessed row,
   *  for the case where the two rows are rendered by DIFFERENT components and
   *  cannot use the `secondRow` slot (datakit's standalone sub-bar). Prefer `secondRow`. */
  surface?: "base" | "recessed"
  /** Skin only — palette, per-tool tint, z-order. NOT geometry: height, padding
   *  and gutter come from the props and tokens above, and a `check-tool-chassis`
   *  lint rule fails the build on a geometry class here. That escape hatch is
   *  how seven call sites ended up with four heights and four gutters. */
  className?: string
  /** How a skin sets `--tool-bar-bg` / `--tool-bar-sub-bg` / `--tool-bar-line`.
   *  Colour tokens only — geometry does not have a token here to set. */
  style?: React.CSSProperties
  children: React.ReactNode
}

/**
 * The tool's sticky header region: one or two rows, one gutter, one sticky
 * context, one height.
 *
 * It sticks to `--tool-sticky-top`, never `--nav-h`. `--nav-h` exists in
 * apps/web's globals.css alone, so in apps/desktop the whole declaration would
 * be invalid and silently dropped — and the right offset there is 0, which is
 * this token's fallback. The host maps the two (apps/web: `--tool-sticky-top:
 * var(--nav-h)`).
 *
 * `--tool-pad` is owned by the HOST SHELL, not by the tool — the same rule that
 * keeps viewport math out of `packages/tools/*`. A tool that sets its own
 * gutter is a tool whose bar no longer lines up with the body beneath it.
 */
export function ToolStrip({ secondRow, sticky = true, surface = "base", className, style, children }: ToolStripProps) {
  return (
    <div
      style={style}
      className={cn(
        "flex-none border-b border-solid",
        STRIP_LINE,
        surface === "recessed" ? cn("z-strip", STRIP_SUB_BG) : cn("z-sticky", STRIP_BG),
        sticky && "sticky top-[var(--tool-sticky-top,0px)]",
        className,
      )}
    >
      <StripRow surface={surface}>{children}</StripRow>
      {present(secondRow) && <StripRow surface="recessed">{secondRow}</StripRow>}
    </div>
  )
}

/**
 * The 32px chamfered glyph that used to open a tool bar.
 *
 * @deprecated Not used by headers any more: decorative seals were removed from
 * every tool header. Still exported so nothing breaks. Do not add it to a new
 * header or bar.
 *
 * `hue` tints the seal for a game-scoped tool (mhwilds' emerald) without
 * forking the component — pass any colour expression.
 */
export function ToolSeal({
  icon,
  label,
  hue,
  solid,
  className,
}: {
  icon?: IconName
  /** A short wordmark instead of a glyph (TCG Pocket's "TCG"). */
  label?: React.ReactNode
  hue?: string
  /** Filled accent block rather than the soft tinted one. Reserved for a tool
   *  whose bar IS the app bar — a tool that owns the whole viewport — so the
   *  fill still reads as "this is a different level", not as decoration. */
  solid?: boolean
  className?: string
}) {
  return (
    <span
      style={
        hue
          ? ({
              "--cut-line": `color-mix(in srgb, ${hue} 45%, transparent)`,
              borderColor: `color-mix(in srgb, ${hue} 45%, transparent)`,
              background: solid ? hue : `color-mix(in srgb, ${hue} 14%, transparent)`,
              color: solid ? "var(--naranja-ink)" : hue,
            } as React.CSSProperties)
          : undefined
      }
      className={cn(
        "cut-tag cut-tag-edge chamfer-8 grid size-control-sm flex-none place-items-center border border-solid",
        !hue &&
          (solid
            ? "[--cut-line:var(--accent)] border-accent bg-accent text-accent-ink"
            : "[--cut-line:var(--accent-line)] border-accent-line bg-accent-soft text-accent"),
        label && "font-display text-15 font-bold tracking-text",
        className,
      )}
    >
      {icon ? <Icon name={icon} size={17} /> : label}
    </span>
  )
}

/**
 * The title cluster of a bar: the tool's name as a real heading, with an
 * optional one-line description underneath.
 *
 * The title is an `<h1>` by default, because a tool's bar is the page's only
 * name and screen readers need it. Pass `as` to downgrade where the page
 * already has an `h1` (a hero, a landing).
 *
 * The title is one line, 18px display face. The description is sentence case, muted,
 * 13px, truncated, and hidden below `sm` (it would wrap or fight the controls).
 * Never put mono tracked caps in the description.
 */
export function ToolTitle({
  title,
  description,
  as = "h1",
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  as?: "h1" | "h2" | "h3" | "p" | "div"
  className?: string
}) {
  const Tag = as
  return (
    <div className={cn("grid min-w-0", className)}>
      <Tag className="truncate font-display text-18 font-bold uppercase not-italic leading-[1.05] tracking-display">{title}</Tag>
      {present(description) && <p className="truncate text-13 leading-[1.2] text-txt-muted max-sm:hidden">{description}</p>}
    </div>
  )
}

/**
 * One header for every surface that needs one — and, by the rule on `density`,
 * none for the ones that do not. It absorbs the chassis that grew in parallel
 * under `(herramientas)` AND the eight hand-rolled headers on the site's own
 * index pages, which never heard about the tool canon and drifted the other way
 * (72px and 80px against the tools' 66px).
 *
 * The `page` rung is `clamp(32px,4vw,52px)`, down from 66. The drift is the
 * evidence: every tool that hand-rolled a title picked something SMALLER, because
 * 66px of condensed italic over a thirty-row list is a poster, not a header.
 *
 * The `bar` density sticks to `--tool-sticky-top`, never `--nav-h`. `--nav-h` is
 * defined in apps/web's globals.css only; in apps/desktop the whole declaration
 * would be invalid and silently dropped, and the correct offset there is 0 —
 * which is exactly this token's fallback.
 */
/**
 * The style a bar hands its subtree: the domain's colour skin, plus — when a
 * `hue` is given — the accent tokens re-pointed at it. Tabs read `--accent`,
 * primary buttons read `--accent`, focus rings read `--focus-line`, so one `hue`
 * recolours all three without each control knowing the game.
 */
function barStyle(skin?: React.CSSProperties, hue?: string): React.CSSProperties | undefined {
  if (!skin && !hue) return undefined
  const accent = hue
    ? ({
        "--accent": hue,
        "--accent-bright": hue,
        "--accent-line": `color-mix(in srgb, ${hue} 45%, transparent)`,
        "--accent-soft": `color-mix(in srgb, ${hue} 14%, transparent)`,
        "--focus-line": hue,
        "--tool-action-hue": hue,
      } as React.CSSProperties)
    : {}
  return { ...skin, ...accent }
}

export function ToolHeader({
  density = "page",
  hue,
  skin,
  tabs,
  context,
  title,
  description,
  meta,
  actions,
  titleAs,
  sticky = true,
  className,
}: ToolHeaderProps) {
  if (density === "bar") {
    // One row, one sticky context. Order: [title][tabs] …flex… [meta][context] | [actions].
    // The tabs and the title share the row and the tabs wrap to a second row only
    // when the row is full — no forced second row. Groups are separated by spacing,
    // and by one hairline before the actions when there is something to separate from.
    const hasEnd = present(meta) || present(context)
    return (
      <ToolStrip sticky={sticky} className={className} style={barStyle(skin, hue)}>
        <ToolTitle as={titleAs} title={title} description={description} className="max-w-[min(100%,28rem)]" />
        {present(tabs) && <div className="flex min-w-0 max-w-full items-center">{tabs}</div>}
        <ToolBarSpacer />
        {present(meta) && <div className="flex min-w-0 flex-wrap items-center gap-2 text-13 text-txt-muted">{meta}</div>}
        {present(context) && <div className="flex min-w-0 items-center">{context}</div>}
        {present(actions) && (
          <>
            {hasEnd && <ToolBarDivider />}
            <div className="ml-auto flex min-w-0 items-center">{actions}</div>
          </>
        )}
      </ToolStrip>
    )
  }

  const Heading = titleAs ?? "h1"
  return (
    <header
      className={cn(
        "flex flex-wrap items-end justify-between gap-6 border-b border-solid border-line pb-5 pt-1",
        className,
      )}
    >
      <div className="min-w-0">
        <Heading className={cn(DISPLAY_VOICE, "mb-3 text-[clamp(2rem,4vw,3.25rem)]")}>{title}</Heading>
        {present(description) && <p className="max-w-[58ch] text-pretty text-15 leading-[1.5] text-txt-muted">{description}</p>}
      </div>
      {(present(meta) || present(actions)) && (
        <div className="flex flex-wrap items-center gap-[0.625rem]">
          {meta}
          {actions}
        </div>
      )}
    </header>
  )
}

/** `cond && <X/>` evaluates to `false`, not `null`, so a `!= null` test renders
 *  the wrapper anyway — an empty row that still spends its margin and reads as a
 *  stray gap. Every optional slot in this file goes through this instead. */
const present = (node: React.ReactNode) => node !== null && node !== undefined && node !== false && node !== ""

/**
 * The height of a `SectionBar`, as a token rather than a literal.
 *
 * A view that owns the full viewport subtracts this from `100dvh` to build its
 * scrollport (`--tool-vh`). Respelling `37px` at such a call site is a silent
 * breakage waiting for the next height change: the bar moves, the scrollport
 * does not, and nothing errors — it just scrolls wrong.
 */
// In rem, like every other chassis height, so the bar grows with the type it
// contains when the display scale steps up. The host subtracts THIS from
// 100dvh, so a px value here against a rem bar is a scrollport that overflows
// the window by the difference.
export const SECTION_BAR_H = "2.3125rem"

/**
 * "Go up one level", on its own.
 *
 * The bare atom, for the two views whose back link shares a row with something
 * else (a labelled field) and therefore cannot use the bar. Everything else
 * gets it through `SectionBar`, which is what makes the affordance look and
 * behave identically wherever it appears.
 */
export function BackLink({
  label,
  onBack,
  href,
  className,
}: {
  label: React.ReactNode
  /** Click handler for a host that navigates by state (the launcher). */
  onBack?: () => void
  /** Href for a host that navigates by URL. Ignored when `onBack` is given. */
  href?: string
  className?: string
}) {
  const cls = cn(
    "focus-ring inline-flex min-h-6 items-center gap-1.5 text-12 uppercase tracking-caps text-txt-muted transition-colors hover:text-accent-bright",
    className,
  )
  const inner = (
    <>
      <Icon name="back" size={13} /> {label}
    </>
  )
  if (!onBack && href) {
    const Link = getLink()
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onBack} className={cls}>
      {inner}
    </button>
  )
}

/**
 * The depth-one navigation row: back link, optionally the name of where you
 * are, optionally the controls that belong to LEAVING.
 *
 * Deliberately NOT built on `ToolStrip`. A tool bar is 58px because it carries
 * a seal over a title over a description line; a row whose whole job is "go up one
 * level" has no business being that tall, and the first attempt at sharing the
 * chassis produced exactly that — a header three times the weight of the thing
 * it labels. The two bars only ever agreed on having a border. What is shared
 * is the ATOM (`BackLink`), not the chassis.
 *
 * Corollary for `actions`: a view's PRIMARY action stays in the body next to
 * what it acts on. This slot is for controls that belong to the act of leaving
 * — an editor's Cancel/Save — never for hoisting a Play or Install button up
 * into the navigation row.
 */
export function SectionBar({
  label,
  onBack,
  href,
  title,
  actions,
  bordered = false,
  className,
}: {
  label: React.ReactNode
  onBack?: () => void
  href?: string
  /** Where you are. Quiet body-size text: the bar navigates, it does not shout. */
  title?: React.ReactNode
  actions?: React.ReactNode
  /** A view that owns the full height (a tool) needs the row to read as a fixed
   *  bar. One that scrolls with its page (a pack) does not want a rule cutting
   *  across its own heading. */
  bordered?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        bordered
          ? // Explicit height, not padding — see `SECTION_BAR_H`.
            "flex h-[var(--section-bar-h,2.3125rem)] shrink-0 items-center gap-3 border-b border-solid border-line px-4"
          : "mb-4 flex items-center gap-3",
        className,
      )}
    >
      <BackLink label={label} onBack={onBack} href={href} />
      {present(title) && (
        <span className="min-w-0 flex-1 truncate text-14 font-medium text-txt">{title}</span>
      )}
      {present(actions) && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export interface ToolBarProps {
  /** Sticks the row under the host chrome. Use for a bar that must survive a
   *  long scroll (a card grid, a file list); leave off for a short page. */
  sticky?: boolean
  /** A wrapping row of filter chips, rendered under the control row. Chips are
   *  a variable-length set: inline they would push the primary action off the
   *  end of the bar the moment a tool has more than a handful. */
  filters?: React.ReactNode
  /** Result count / status line. Rendered BELOW the control row, never inside
   *  it — a count wedged between controls moves every time the filter changes
   *  and drags the whole row's tab order with it. */
  note?: React.ReactNode
  className?: string
  children?: React.ReactNode
}

/**
 * The control row that sits under a `ToolHeader`. A bare flex row, deliberately
 * with no panel chrome of its own: the controls inside it already carry the
 * system's outlines, and wrapping them in a second bordered box double-frames
 * every filter.
 *
 * Canonical order — search · seg · select · `<ToolBarSpacer/>` · view toggle ·
 * one primary action.
 */
export function ToolBar({ sticky, filters, note, className, children }: ToolBarProps) {
  return (
    <div
      className={cn(
        "mb-5 mt-4",
        sticky && "sticky top-[var(--tool-sticky-top,0px)] z-section -mx-[var(--tool-pad,0px)] bg-base/90 px-[var(--tool-pad,0px)] py-2 backdrop-blur-[10px]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">{children}</div>
      {present(filters) && <div className="mt-3 flex flex-wrap gap-[0.4375rem]">{filters}</div>}
      {present(note) && <div className="mt-[0.625rem] font-mono text-12 leading-none text-txt-dim">{note}</div>}
    </div>
  )
}

/** Pushes the controls that follow it to the trailing edge of a `ToolBar`. */
export function ToolBarSpacer() {
  return <span className="flex-1" />
}

/** Vertical hairline between two control clusters in a `ToolBar`. */
export function ToolBarDivider({ className }: { className?: string }) {
  return <span className={cn("my-[2px] w-px flex-none self-stretch bg-line", className)} />
}
