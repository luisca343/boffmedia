"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { cn } from "../cn"
import { useT } from "../i18n"
import { useDismiss } from "../hooks/use-dismiss"
import { CAPTION } from "./caption"
import { Icon, type IconName } from "./icon"
import { Button } from "./button"
import { Kbd } from "./kbd"
import { TONE_STYLE, type Tone } from "./tone"
import { bareTriggerProps } from "./trigger-a11y"

export interface MenuItem {
  label?: React.ReactNode
  icon?: IconName
  onSelect?: () => void
  danger?: boolean
  /** When defined the item is a radio-style choice (role="menuitemradio") and a
   *  check marks the current one. */
  checked?: boolean
  /** Colours the item icon from the shared tone vocabulary. */
  tone?: Tone
  disabled?: boolean
  sep?: boolean
  header?: React.ReactNode
  shortcut?: React.ReactNode
  node?: React.ReactNode | ((ctx: { close: () => void }) => React.ReactNode)
}

export interface MenuProps {
  trigger?: React.ReactNode
  label?: React.ReactNode
  icon?: IconName
  variant?: "default" | "pri" | "ghost" | "danger"
  size?: "sm" | "lg"
  items: MenuItem[]
  align?: "start" | "end"
  "aria-label"?: string
}


// Position before paint on the client (no flash at 0,0); degrade to a passive
// effect on the server, where useLayoutEffect warns and the popup never renders
// open anyway.
const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

export function Menu({
  trigger,
  label,
  icon = "chevronDown",
  variant = "default",
  size,
  items,
  align = "start",
  "aria-label": accName,
}: MenuProps) {
  const t = useT()
  const resolvedLabel = label ?? t("actions")
  const [open, setOpen] = React.useState(false)
  const [active, setActive] = React.useState(-1)
  const rootRef = React.useRef<HTMLSpanElement>(null)
  // The popup is rendered in a portal (below), so it escapes any ancestor's
  // clip-path or overflow — a card's `.cut-corner` clip would otherwise swallow
  // the menu whole. Its own ref keeps outside-click dismissal from treating a
  // click on a menu item as a click "outside" the menu.
  const menuRef = React.useRef<HTMLDivElement>(null)
  const itemRefs = React.useRef<(HTMLButtonElement | null)[]>([])
  const [coords, setCoords] = React.useState<{ top?: number; bottom?: number; left?: number; right?: number }>({})
  const acting = items
    .map((it, i) => (it.sep || it.node || it.header || it.disabled ? null : i))
    .filter((i): i is number => i != null)

  const focusTrigger = () => rootRef.current?.querySelector<HTMLElement>("[data-menu-trigger]")?.focus()

  useDismiss(
    rootRef,
    (reason) => {
      setOpen(false)
      if (reason === "escape") focusTrigger()
    },
    open,
    menuRef,
  )

  // Anchor the fixed popup to the trigger, and re-anchor as the page scrolls (a
  // menu opened from a card in a scrolling grid must track its trigger). Flips
  // above the trigger when there is not enough room below.
  useIsoLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const trig = rootRef.current?.querySelector<HTMLElement>("[data-menu-trigger]")
      if (!trig) return
      const r = trig.getBoundingClientRect()
      const estHeight = acting.length * 40 + 24
      const openUp = r.bottom + estHeight > window.innerHeight - 8 && r.top - estHeight > 8
      setCoords({
        top: openUp ? undefined : r.bottom + 6,
        bottom: openUp ? window.innerHeight - r.top + 6 : undefined,
        ...(align === "end"
          ? { right: Math.max(8, window.innerWidth - r.right) }
          : { left: Math.max(8, r.left) }),
      })
    }
    place()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [open, align, acting.length])

  React.useEffect(() => {
    if (open && active >= 0) itemRefs.current[active]?.focus()
  }, [open, active])

  const openWith = (idx: number) => {
    setOpen(true)
    setActive(idx)
  }
  const openIndex = () => {
    const checked = acting.find((i) => items[i].checked)
    return checked ?? (acting.length ? acting[0] : -1)
  }
  const onTrigKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      openWith(acting.length ? acting[0] : -1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      openWith(acting.length ? acting[acting.length - 1] : -1)
    }
  }
  // A custom trigger keeps its own handlers; ours run after them unless the
  // child already handled the event. Enter/Space on a native button or link are
  // left to its click, so the menu does not toggle twice.
  const triggerProps = (child?: React.ReactElement<Record<string, any>>) => ({
    ...bareTriggerProps(child),
    "data-menu-trigger": true,
    "aria-haspopup": "menu" as const,
    "aria-expanded": open,
    onClick: (e: React.MouseEvent) => {
      child?.props.onClick?.(e)
      if (e.defaultPrevented) return
      if (open) setOpen(false)
      // A keyboard-initiated click (detail 0) lands on the checked item, else the
      // first enabled one, as the menu-button pattern asks; a pointer click opens
      // with focus left on the trigger.
      else openWith(e.detail === 0 ? openIndex() : -1)
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      child?.props.onKeyDown?.(e)
      if (e.defaultPrevented) return
      if ((e.key === "Enter" || e.key === " ") && /^(BUTTON|A)$/.test(e.currentTarget.tagName)) return
      if (e.key === "Escape" && open) {
        e.preventDefault()
        setOpen(false)
        return
      }
      if ((e.key === "Enter" || e.key === " ") && open) {
        e.preventDefault()
        setOpen(false)
        return
      }
      onTrigKey(e)
    },
  })
  const step = (dir: number) => {
    const pos = acting.indexOf(active)
    setActive(acting[(pos + dir + acting.length) % acting.length])
  }
  const onItemKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      step(1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      step(-1)
    } else if (e.key === "Home") {
      e.preventDefault()
      setActive(acting[0])
    } else if (e.key === "End") {
      e.preventDefault()
      setActive(acting[acting.length - 1])
    } else if (e.key === "Tab") {
      setOpen(false)
    }
  }
  const choose = (it: MenuItem) => {
    setOpen(false)
    focusTrigger()
    it.onSelect?.()
  }

  return (
    <span ref={rootRef} className="relative inline-flex">
      {trigger ? (
        React.isValidElement(trigger) ? (
          React.cloneElement(trigger as React.ReactElement<Record<string, any>>, triggerProps(trigger as React.ReactElement<Record<string, any>>))
        ) : (
          <button type="button" className="focus-ring inline-flex" {...triggerProps()}>
            {trigger}
          </button>
        )
      ) : (
        <Button
          data-menu-trigger
          variant={variant}
          size={size}
          iconRight={icon}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={typeof accName === "string" ? accName : undefined}
          className={cn(open && "border-accent text-accent-bright")}
          onClick={() => (open ? setOpen(false) : openWith(-1))}
          onKeyDown={onTrigKey}
        >
          {resolvedLabel}
        </Button>
      )}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={typeof (accName || resolvedLabel) === "string" ? (accName as string) || (resolvedLabel as string) : undefined}
            onKeyDown={onItemKey}
            style={{ position: "fixed", top: coords.top, bottom: coords.bottom, left: coords.left, right: coords.right }}
            className={cn(
              "z-float shadow-pop min-w-[13.5rem] flex flex-col p-[0.375rem] bg-panel border border-solid border-line-2",
              "cut-tag cut-tag-edge chamfer-8 [--cut-line:var(--line-2)]",
              "animate-[bm-menu-in_0.12s_ease-out] motion-reduce:animate-none",
            )}
          >
          {items.map((it, i) =>
            it.sep ? (
              <span key={"s" + i} role="separator" className="h-px my-[0.3125rem] mx-1 bg-line" />
            ) : it.header ? (
              <span key={"h" + i} className={cn(CAPTION, "pt-2 px-[0.6875rem] pb-1 text-txt-dim")}>
                {it.header}
              </span>
            ) : it.node ? (
              <div key={"n" + i} className="p-[2px]">
                {typeof it.node === "function" ? it.node({ close: () => setOpen(false) }) : it.node}
              </div>
            ) : (
              <MenuItemButton
                key={i}
                it={it}
                active={active === i}
                itemRef={(el) => {
                  itemRefs.current[i] = el
                }}
                onHover={() => setActive(i)}
                onChoose={() => choose(it)}
              />
            ),
          )}
          </div>,
          document.body,
        )}
    </span>
  )
}

/** One actionable menu row. Exported for tests: it carries the roving tabindex and
 *  the menuitem / menuitemradio semantics. */
export function MenuItemButton({
  it,
  active,
  itemRef,
  onHover,
  onChoose,
}: {
  it: MenuItem
  active: boolean
  itemRef?: React.Ref<HTMLButtonElement>
  onHover?: () => void
  onChoose?: () => void
}) {
  return (
    <button
      type="button"
      role={it.checked !== undefined ? "menuitemradio" : "menuitem"}
      aria-checked={it.checked}
      disabled={it.disabled}
      ref={itemRef}
      tabIndex={active ? 0 : -1}
      onMouseEnter={onHover}
      onClick={onChoose}
      className={cn(
        "group/mi flex items-center gap-[0.6875rem] w-full text-left py-[0.5625rem] px-[0.6875rem] border-0 bg-transparent cursor-pointer",
        "font-body text-14 font-medium leading-[1.2] transition-[background,color] duration-fast ease-std outline-none",
        "disabled:opacity-disabled disabled:cursor-not-allowed",
        it.danger
          ? "text-bad hover:bg-bad-soft focus-visible:bg-bad-soft"
          : "text-txt hover:bg-accent-soft hover:text-accent-bright focus-visible:bg-accent-soft focus-visible:text-accent-bright",
      )}
    >
      {it.icon && (
        <Icon
          name={it.icon}
          size={15}
          className={cn(
            "flex-none",
            it.danger
              ? "text-bad"
              : it.tone
                ? TONE_STYLE[it.tone].fg
                : "text-txt-muted group-hover/mi:text-accent group-focus-visible/mi:text-accent",
          )}
        />
      )}
      <span className="flex-1">{it.label}</span>
      {it.checked && <Icon name="check" size={14} className="flex-none text-accent" />}
      {it.shortcut && <Kbd>{it.shortcut}</Kbd>}
      </button>
  )
}

export const Dropdown = Menu
