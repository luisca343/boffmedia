import * as React from "react"
import { cn } from "../cn"
import { Icon, type IconName } from "./icon"
import { BTN_BASE, BTN_VARIANTS, BTN_VOICE } from "./button"
import { ToolBarDivider } from "./tool-header"

/**
 * The action cluster of a tool bar.
 *
 * Model (owner direction: one solid action at most, the rest quiet):
 * - `primary` — ONE solid accent button (`share | save | import | export`). It takes
 *   the tool's `hue`. Use it for the action the tool exists for. Omit it when no
 *   action deserves the weight; never pick two.
 * - secondary — borderless ghost buttons. Icon + label from `lg`; icon-only with a
 *   native tooltip and an accessible name below `lg`; folded into the overflow menu
 *   below `sm`.
 * - `rare` — import/export that most sessions never touch. Inline from `xl`; in the
 *   overflow menu below `xl`.
 * - reset — always icon-only and quiet, after a hairline. Two presses: the first
 *   opens a confirm popover anchored to the cluster, the second performs it.
 * - `extra` — tool-specific controls rendered in the same row (before the standard
 *   cluster, or after it, before reset). Use `ToolHeaderButton` for them so they match.
 *
 * Labels are PROPS, not `useT()` calls: `@boffmedia/ui` is host-agnostic and cannot
 * reach next-intl, so each host passes its own translated strings.
 *
 * Responsive: inline rendering starts at `sm` (640px). Below `sm` the secondary
 * actions, saves and reset move into the "Más acciones" overflow menu. Both trees
 * are rendered and CSS picks one, so there is never a second set of focusable
 * controls on screen (the menu items only exist while the menu is open).
 *
 * Overflow menu: a menu-button. Enter, Space or ArrowDown opens it and moves focus
 * to the first item; ArrowUp/ArrowDown/Home/End move; Escape closes and returns
 * focus to the trigger; Tab closes it.
 */

export interface ToolSaveEntry {
  id: string
  name: string
  /** Epoch ms; shown as a hint when present. */
  updatedAt?: number
}

export interface ToolActionLabels {
  share: string
  save: string
  saves: string
  import: string
  export: string
  reset: string
  /** Question shown in the armed reset popover, e.g. "Reset everything?". */
  resetConfirm: string
  /** Label of the destructive button inside the armed reset popover. */
  resetYes: string
  cancel: string
  /** Accessible name of the overflow trigger (narrow screens). */
  more: string
  /** Shown in the saves list when there are none. */
  noSaves: string
}

export type ToolActionKey = "share" | "save" | "import" | "export"

export interface ToolActionsProps {
  labels: ToolActionLabels
  onShare?: () => void
  /** Save the current state. A host that wants a name prompt does it here. */
  onSave?: () => void
  /** Named saved configs. Loading one calls `onLoadSave`. */
  saves?: ToolSaveEntry[]
  onLoadSave?: (id: string) => void
  onImport?: () => void
  onExport?: () => void
  onReset?: () => void
  /** Domain accent for hover, focus and the primary fill, e.g. `var(--mh-bright)`. */
  hue?: string
  /** The one solid action. Ignored when its handler is absent. */
  primary?: ToolActionKey
  /** Rare actions: inline from `xl`, in the overflow menu below it. */
  rare?: Array<"import" | "export">
  /** Tool-specific controls in the same row. `before` precedes the standard cluster;
   *  `after` follows the saves/secondary/rare group and precedes the reset divider. */
  extra?: { before?: React.ReactNode; after?: React.ReactNode }
  className?: string
}

const ICON: Record<ToolActionKey, IconName> = { share: "link", save: "save", import: "upload", export: "download" }

/** Built on the Button chassis, quiet voice at 32px (Controls board "Discreto":
 *  square, always 32). `--tool-action-hue` re-points the tool's own colour. */
const VARIANT = {
  primary: cn(
    BTN_VARIANTS.pri,
    "[--cut-line:var(--tool-action-hue,var(--accent))] [--cut-fill:var(--tool-action-hue,var(--accent))]",
    "hover:[--cut-line:var(--tool-action-hue,var(--accent-bright))] hover:[--cut-fill:var(--tool-action-hue,var(--accent-bright))] hover:brightness-110",
  ),
  ghost: cn(
    BTN_VARIANTS.ghost,
    "hover:text-[var(--tool-action-hue,var(--accent-bright))]",
  ),
  icon: cn(
    BTN_VARIANTS.ghost,
    "size-control-sm px-0 text-txt-muted",
    "hover:text-[var(--tool-action-hue,var(--accent-bright))]",
  ),
} as const

/** Icon-only below a breakpoint: the label stays in the DOM (accessible name, title) but
 *  is visually removed; the square button is the whole control. Static strings so
 *  Tailwind generates them. */
const ICON_ONLY = {
  sm: { btn: "max-sm:w-control-sm max-sm:px-0", label: "max-sm:sr-only" },
  lg: { btn: "max-lg:w-control-sm max-lg:px-0", label: "max-lg:sr-only" },
} as const

const BASE = cn(BTN_BASE, BTN_VOICE.quiet, "h-control-sm flex-none gap-1.5 px-2.5 disabled:opacity-disabled disabled:cursor-not-allowed")

export interface ToolHeaderButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name and native tooltip. Always required: an icon-only control must have one. */
  label: string
  icon?: IconName
  /** `primary`: solid accent, one per header. `ghost`: borderless text button.
   *  `icon`: borderless square with the label for assistive tech only. */
  variant?: "primary" | "ghost" | "icon"
  /** Below this breakpoint the label is removed visually and the button is a square icon. */
  iconOnlyBelow?: "sm" | "lg"
}

/**
 * One header button, in the bar's grammar. Compose it for any tool-specific CTA
 * (e.g. "Nueva sesión" as `variant="primary"`) so it matches `ToolActions` exactly.
 * It does not restyle the global `Button`.
 */
export const ToolHeaderButton = React.forwardRef<HTMLButtonElement, ToolHeaderButtonProps>(function ToolHeaderButton(
  { label, icon, variant = "ghost", iconOnlyBelow, className, type = "button", ...rest },
  ref,
) {
  const iconOnly = variant === "icon"
  return (
    <button
      ref={ref}
      type={type}
      title={label}
      className={cn(
        BASE,
        VARIANT[variant],
        iconOnlyBelow && ICON_ONLY[iconOnlyBelow].btn,
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={iconOnly ? 15 : 13} />}
      <span className={cn(iconOnly && "sr-only", iconOnlyBelow && ICON_ONLY[iconOnlyBelow].label)}>{label}</span>
    </button>
  )
})

/** Trailing controls shown on the bar's edge. Visible means in the DOM and not `sr-only`. */
const SELECT =
  "h-control-sm border border-solid border-line bg-transparent px-2 text-13 text-txt-muted transition-colors focus-ring"

const POPOVER =
  "absolute right-0 top-full z-dropdown mt-2 flex max-w-[18rem] flex-wrap items-center gap-2 border border-solid border-line-2 bg-panel p-2.5 shadow-pop"

export function ToolActions({
  labels,
  onShare,
  onSave,
  saves,
  onLoadSave,
  onImport,
  onExport,
  onReset,
  hue,
  primary,
  rare,
  extra,
  className,
}: ToolActionsProps) {
  const [armed, setArmed] = React.useState(false)
  const [menuOpen, setMenuOpen] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const menuRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const resetRef = React.useRef<HTMLButtonElement>(null)
  const menuId = React.useId()

  const handlers: Record<ToolActionKey, (() => void) | undefined> = {
    share: onShare,
    save: onSave,
    import: onImport,
    export: onExport,
  }
  const rareSet = new Set(rare ?? [])
  const hasSaves = !!saves && saves.length > 0
  const primaryKey = primary && handlers[primary] ? primary : undefined

  const defs = (Object.keys(handlers) as ToolActionKey[])
    .filter((k) => handlers[k] && k !== primaryKey)
    .map((k) => ({ key: k, icon: ICON[k], label: labels[k], onClick: handlers[k]! }))
  const secondary = defs.filter((d) => !rareSet.has(d.key as "import" | "export"))
  const rareDefs = defs.filter((d) => rareSet.has(d.key as "import" | "export"))
  const primaryDef = primaryKey
    ? { key: primaryKey, icon: ICON[primaryKey], label: labels[primaryKey], onClick: handlers[primaryKey]! }
    : undefined

  // Outside click and Escape close the overflow menu; Escape returns focus to its trigger.
  React.useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [menuOpen])

  // Opening the menu moves focus to its first visible item (menu-button pattern).
  React.useEffect(() => {
    if (menuOpen) visibleItems(menuRef.current)[0]?.focus()
  }, [menuOpen])

  // The reset popover: outside click and Escape disarm it.
  React.useEffect(() => {
    if (!armed) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setArmed(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setArmed(false)
        // Reset is inline only from sm; below that it lives in the overflow menu, so
        // fall back to the trigger rather than dropping focus onto the body.
        const target = isVisible(resetRef.current) ? resetRef.current : triggerRef.current
        target?.focus()
      }
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [armed])

  const hasOverflow = secondary.length > 0 || rareDefs.length > 0 || hasSaves || !!onReset
  const hasAny = !!primaryDef || hasOverflow || !!extra?.before || !!extra?.after
  if (!hasAny) return null

  const accentStyle = hue ? ({ "--tool-action-hue": hue } as React.CSSProperties) : undefined
  // Trigger shows below `xl` when there are rare items (they live in the menu there),
  // otherwise below `sm` only.
  const triggerVisibility = rareDefs.length > 0 ? "flex xl:hidden" : "flex sm:hidden"

  const onMenuKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = visibleItems(menuRef.current)
    if (items.length === 0) return
    const i = items.indexOf(document.activeElement as HTMLElement)
    const focusAt = (n: number) => items[(n + items.length) % items.length]?.focus()
    if (e.key === "ArrowDown") {
      e.preventDefault()
      focusAt(i < 0 ? 0 : i + 1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      focusAt(i < 0 ? items.length - 1 : i - 1)
    } else if (e.key === "Home") {
      e.preventDefault()
      items[0]?.focus()
    } else if (e.key === "End") {
      e.preventDefault()
      items[items.length - 1]?.focus()
    } else if (e.key === "Tab") {
      setMenuOpen(false)
    }
  }

  const resetButton = onReset && (
    <ToolHeaderButton
      ref={resetRef}
      variant="icon"
      icon="refresh"
      label={labels.reset}
      aria-expanded={armed}
      onClick={() => setArmed((a) => !a)}
    />
  )

  return (
    <div ref={rootRef} className={cn("relative flex flex-wrap items-center gap-1", className)} style={accentStyle}>
      {/* Always visible: the tool's own leading CTA and the primary action (an icon square below sm). */}
      {extra?.before}
      {primaryDef && (
        <ToolHeaderButton
          variant="primary"
          icon={primaryDef.icon}
          label={primaryDef.label}
          iconOnlyBelow="sm"
          onClick={primaryDef.onClick}
        />
      )}

      {/* Inline cluster, sm and up. Below sm these move into the overflow menu. */}
      <div className="hidden flex-wrap items-center gap-1 sm:flex">
        {secondary.map((a) => (
          <ToolHeaderButton key={a.key} variant="ghost" icon={a.icon} label={a.label} iconOnlyBelow="lg" onClick={a.onClick} />
        ))}
        {hasSaves && (
          <label className="inline-flex items-center">
            <span className="sr-only">{labels.saves}</span>
            <select
              aria-label={labels.saves}
              className={SELECT}
              value=""
              onChange={(e) => {
                if (e.target.value) onLoadSave?.(e.target.value)
              }}
            >
              <option value="">{labels.saves}</option>
              {saves!.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {/* Rare actions: their own group from `xl`; `contents` keeps the wrapper out of the row. */}
        {rareDefs.length > 0 && (
          <span className="hidden items-center gap-1 xl:contents">
            {rareDefs.map((a) => (
              <ToolHeaderButton key={a.key} variant="ghost" icon={a.icon} label={a.label} onClick={a.onClick} />
            ))}
          </span>
        )}
        {extra?.after}
        {resetButton && (
          <>
            <ToolBarDivider className="mx-1" />
            {resetButton}
          </>
        )}
      </div>

      {/* Reset confirm, anchored to the cluster's trailing edge where reset sits. */}
      {armed && onReset && (
        <div role="group" aria-label={labels.resetConfirm} className={POPOVER}>
          <span className="text-13 text-txt">{labels.resetConfirm}</span>
          <div className="flex items-center gap-1">
            <ToolHeaderButton
              variant="ghost"
              icon="trash"
              label={labels.resetYes}
              className="text-bad hover:text-bad"
              autoFocus
              onClick={() => {
                setArmed(false)
                onReset()
              }}
            />
            <ToolHeaderButton variant="ghost" label={labels.cancel} onClick={() => setArmed(false)} />
          </div>
        </div>
      )}

      {/* Overflow menu. Items carry their own breakpoint visibility; the menu only
          exists while open, so hidden items never reach the tab order. */}
      {hasOverflow && (
        <div ref={menuRef} className={cn("relative", triggerVisibility)}>
          <ToolHeaderButton
            ref={triggerRef}
            variant="icon"
            icon="more"
            label={labels.more}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
            onClick={() => setMenuOpen((o) => !o)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault()
                setMenuOpen(true)
              }
            }}
          />
          {menuOpen && (
            <div
              id={menuId}
              role="menu"
              aria-label={labels.more}
              onKeyDown={onMenuKey}
              className="absolute right-0 top-full z-dropdown mt-1 grid min-w-[12rem] gap-px border border-solid border-line-2 bg-panel p-1 shadow-pop"
            >
              {secondary.map((a) => (
                <MenuItem key={a.key} className="sm:hidden" icon={a.icon} label={a.label} onClick={a.onClick} onClose={() => setMenuOpen(false)} />
              ))}
              {rareDefs.map((a) => (
                <MenuItem key={a.key} className="xl:hidden" icon={a.icon} label={a.label} onClick={a.onClick} onClose={() => setMenuOpen(false)} />
              ))}
              {hasSaves && (
                <div role="group" aria-label={labels.saves} className="grid sm:hidden">
                  <span className="px-2.5 pb-1 pt-2 text-12 text-txt-dim">{labels.saves}</span>
                  {saves!.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="menuitem"
                      className="px-2.5 py-2 text-left text-13 text-txt-muted hover:bg-panel-2 hover:text-[var(--tool-action-hue,var(--accent-bright))] focus-ring"
                      onClick={() => {
                        setMenuOpen(false)
                        onLoadSave?.(s.id)
                      }}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
              {onReset && (
                <MenuItem
                  className="text-bad sm:hidden"
                  icon="refresh"
                  label={labels.reset}
                  onClick={() => setArmed(true)}
                  onClose={() => setMenuOpen(false)}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MenuItem({
  icon,
  label,
  onClick,
  onClose,
  className,
}: {
  icon: IconName
  label: string
  onClick: () => void
  onClose: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={cn(
        "flex items-center gap-2 px-2.5 py-2 text-left text-13 text-txt-muted hover:bg-panel-2 hover:text-[var(--tool-action-hue,var(--accent-bright))] focus-ring",
        className,
      )}
      onClick={() => {
        onClose()
        onClick()
      }}
    >
      <Icon name={icon} size={13} />
      {label}
    </button>
  )
}

/** Menu items that are actually rendered at the current breakpoint. */
function visibleItems(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return []
  return Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]')).filter(isVisible)
}

function isVisible(el: HTMLElement | null): el is HTMLElement {
  return !!el && el.getClientRects().length > 0
}
