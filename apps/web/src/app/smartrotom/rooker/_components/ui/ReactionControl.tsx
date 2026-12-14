"use client"

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { ActionBtn } from "./ActionBtn"
import { ReactionGlyph } from "./ReactionGlyph"
import {
  REACTIONS,
  REACTION_BY_TYPE,
  totalReactions,
  type ReactionCounts,
  type ReactionType,
} from "../../_utils/reactions"
import { useDisplayStore } from "../../_stores/displayStore"

/**
 * The like button, and the five-reaction tray behind it.
 *
 * The design rule: a plain tap always works. Clicking the button reacts with ❤ (or
 * removes whatever you already left), exactly as a like does on Twitter — so the
 * common case is one tap and nothing new to learn. Hovering opens the tray, where the
 * four Pixelmon reactions live. Readers who set *Reacciones → Solo Me gusta* in
 * Pantalla never see the tray at all, and the control degrades into a like button.
 * The tray sits INSIDE the card (absolute, never fixed) and the action row never
 * changes size when it opens.
 *
 * Keyboard and touch: hover is not the only way in. ArrowUp on the focused button opens
 * the tray (Enter and Space stay a plain like), a long press opens it on touch, the
 * arrow keys move between reactions, Escape closes it and gives focus back to the button.
 *
 * Hovering opens the tray after 280ms (a pass-through must not flash it). It must
 * survive the gap between the button and itself, so closing is deferred on a timer that
 * re-entering cancels — without it the tray snaps shut as the pointer travels the 6px
 * to reach it.
 */
export interface ReactionControlProps {
  reactions: ReactionCounts
  mine: ReactionType | null
  onReact: (type: ReactionType) => void
  disabled?: boolean
}

export function ReactionControl({ reactions, mine, onReact, disabled = false }: ReactionControlProps) {
  const t = useTranslations("rooker")
  const expressive = useDisplayStore((s) => s.reactions) === "cinco"
  const [tray, setTray] = useState(false)
  const [burst, setBurst] = useState<ReactionType | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressed = useRef(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)
  const focusOnOpen = useRef(false)

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
      if (openTimer.current) clearTimeout(openTimer.current)
      if (burstTimer.current) clearTimeout(burstTimer.current)
      if (pressTimer.current) clearTimeout(pressTimer.current)
    },
    [],
  )

  // When the tray was opened from the keyboard, land on the current reaction (or the first).
  useEffect(() => {
    if (!tray || !focusOnOpen.current) return
    focusOnOpen.current = false
    const items = trayRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]")
    if (!items?.length) return
    const i = Math.max(0, REACTIONS.findIndex((r) => r.type === mine))
    items[i]?.focus()
  }, [tray, mine])

  const fire = (type: ReactionType) => {
    if (disabled) return
    onReact(type)
    setBurst(type)
    if (burstTimer.current) clearTimeout(burstTimer.current)
    burstTimer.current = setTimeout(() => setBurst(null), 650)
    setTray(false)
  }

  const open = () => {
    if (!expressive) return
    if (closeTimer.current) clearTimeout(closeTimer.current)
    if (openTimer.current) clearTimeout(openTimer.current)
    openTimer.current = setTimeout(() => setTray(true), 280)
  }
  const keepOpen = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }
  const close = () => {
    if (openTimer.current) clearTimeout(openTimer.current)
    closeTimer.current = setTimeout(() => setTray(false), 180)
  }

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowUp" && expressive && !disabled) {
      e.preventDefault()
      if (closeTimer.current) clearTimeout(closeTimer.current)
      focusOnOpen.current = true
      setTray(true)
    } else if (e.key === "Escape" && tray) {
      setTray(false)
    }
  }

  const onTrayKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(trayRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]") ?? [])
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      setTray(false)
      triggerRef.current?.focus()
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault()
      items[(i + 1) % items.length]?.focus()
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault()
      items[(i - 1 + items.length) % items.length]?.focus()
    } else if (e.key === "Home") {
      e.preventDefault()
      items[0]?.focus()
    } else if (e.key === "End") {
      e.preventDefault()
      items[items.length - 1]?.focus()
    }
  }

  // Touch: a long press opens the tray, and the click that follows it must not also like.
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "touch" || !expressive || disabled) return
    longPressed.current = false
    pressTimer.current = setTimeout(() => {
      longPressed.current = true
      setTray(true)
    }, 450)
  }
  const cancelPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current)
  }

  const total = totalReactions(reactions)
  const active = REACTIONS.find((r) => r.type === mine) ?? null

  return (
    <div
      ref={rootRef}
      className="relative inline-flex"
      onMouseEnter={open}
      onMouseLeave={close}
      onPointerDown={onPointerDown}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onClickCapture={(e) => {
        if (longPressed.current) {
          longPressed.current = false
          e.stopPropagation()
          e.preventDefault()
        }
      }}
      onBlur={(e) => {
        if (tray && !rootRef.current?.contains(e.relatedTarget as Node | null)) setTray(false)
      }}
    >
      <ActionBtn
        label={active ? t("reactions.remove", { reaction: t(`reactions.${active.type}`) }) : t("reactions.heart")}
        variant="heart"
        activeClassName={active ? REACTION_BY_TYPE[active.type].text : undefined}
        buttonRef={triggerRef}
        buttonProps={{
          "aria-haspopup": expressive ? "menu" : undefined,
          "aria-expanded": expressive ? tray : undefined,
          onKeyDown: onTriggerKey,
        }}
        active={Boolean(mine)}
        fillActive={false}
        count={total}
        disabled={disabled}
        onClick={() => fire(mine ?? "heart")}
        icon={
          <span className="relative grid place-items-center">
            <ReactionGlyph type={mine ?? "heart"} size={18} active={Boolean(mine)} />
            {burst && (
              <span className="pointer-events-none absolute inset-0 grid animate-rk-fly place-items-center motion-reduce:animate-none">
                <ReactionGlyph type={burst} size={18} active />
              </span>
            )}
          </span>
        }
      />

      {expressive && tray && (
        <div
          ref={trayRef}
          role="menu"
          onKeyDown={onTrayKey}
          aria-label={t("reactions.trayLabel")}
          onMouseEnter={keepOpen}
          onMouseLeave={close}
          className={cn(
            "absolute bottom-[calc(100%_+_4px)] left-[-0.5rem] z-40 flex animate-rk-pop gap-0.5 rounded-[0.8125rem]",
            "border border-rk-line-strong bg-rk-elevated p-[0.3125rem] shadow-[0_10px_28px_rgb(0_0_0/.4)]",
            "origin-bottom-left motion-reduce:animate-none",
          )}
        >
          {REACTIONS.map((r) => (
            <button
              key={r.type}
              type="button"
              role="menuitemradio"
              title={t(`reactions.${r.type}`)}
              aria-label={t(`reactions.${r.type}`)}
              aria-checked={mine === r.type}
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation()
                fire(r.type)
              }}
              className={cn(
                "grid h-[2.375rem] w-[2.375rem] place-items-center rounded-[0.625rem] transition-transform duration-100",
                "hover:-translate-y-0.5 hover:scale-[1.14] hover:bg-rk-raised motion-reduce:hover:transform-none",
                mine === r.type && REACTION_BY_TYPE[r.type].wash,
              )}
            >
              <ReactionGlyph type={r.type} size={24} active />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
