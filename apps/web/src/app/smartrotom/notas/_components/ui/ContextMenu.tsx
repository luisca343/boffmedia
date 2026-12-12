"use client";

import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Portal } from "./Portal";
import { ThemedLayer } from "./ThemedLayer";
import { Icon, type IconName } from "./Icon";
import { Dab } from "./Dab";
import type { MarkerKey } from "../../_utils/colors";

export interface MenuItem {
  icon?: IconName;
  label?: string;
  onClick?: () => void;
  danger?: boolean;
  sep?: boolean;
  /** Section heading (not focusable). */
  head?: boolean;
  /** Marks the current choice (bold + a check). */
  on?: boolean;
  /** Right-aligned hint, e.g. a shortcut. */
  hint?: string;
  /** A marker swatch before the label ("none" = the outlined stroke). */
  dab?: MarkerKey | "none";
}

/** True for the two keyboard ways to ask for a context menu: Shift+F10 and the ContextMenu key. */
export function isMenuKey(e: { key: string; shiftKey: boolean }): boolean {
  return e.key === "ContextMenu" || (e.shiftKey && e.key === "F10");
}

/** Where to anchor a menu opened from the keyboard: just under the element's left edge. */
export function menuAnchor(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left + 12), y: Math.round(r.bottom - 4) };
}

export function ContextMenu({
  x,
  y,
  items,
  onClose,
}: {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Focus the first item on open, hand focus back to the opener on close. The portal
  // mounts after this component's first effect, so wait a frame for the menu node.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const raf = requestAnimationFrame(() => {
      menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    });
    return () => {
      cancelAnimationFrame(raf);
      if (opener && opener !== document.body && document.contains(opener)) opener.focus();
    };
  }, []);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const els = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (!els.length) return;
    const at = els.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === "ArrowDown") next = (at + 1) % els.length;
    else if (e.key === "ArrowUp") next = (at - 1 + els.length) % els.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = els.length - 1;
    else if (e.key === "Tab") {
      e.preventDefault();
      onClose();
      return;
    }
    if (next >= 0) {
      e.preventDefault();
      els[next].focus();
    }
  };

  const maxX = typeof window !== "undefined" ? window.innerWidth - 224 : 9999;
  const maxY = typeof window !== "undefined" ? window.innerHeight - 24 : 9999;

  return (
    <Portal>
      <ThemedLayer>
        <div
          ref={menu}
          role="menu"
          className="fixed z-[300] max-h-[70%] min-w-[216px] max-w-[300px] animate-nt-pop motion-reduce:animate-none overflow-y-auto rounded-xl border border-nt-line2 bg-nt-raise p-[5px] text-nt-ink shadow-[var(--nt-shadow)] m-phone:!inset-x-2 m-phone:!bottom-2 m-phone:!top-auto m-phone:max-w-none"
          style={{ left: Math.max(8, Math.min(x, maxX)), top: Math.min(y, maxY - 120) }}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={onKeyDown}
        >
          {items.map((it, i) =>
            it.sep ? (
              <div key={i} role="separator" className="mx-1.5 my-[5px] h-px bg-nt-line" />
            ) : it.head ? (
              <div key={i} role="presentation" className="px-2.5 pb-1 pt-2 font-nt-display text-sm font-bold text-nt-ink2">
                {it.label}
              </div>
            ) : (
              <button
                key={i}
                type="button"
                role="menuitem"
                onClick={() => {
                  it.onClick?.();
                  onClose();
                }}
                className={`flex h-[34px] w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-left text-[13.5px] hover:bg-nt-hover-strong focus-visible:bg-nt-hover-strong m-phone:h-11 ${
                  it.on ? "font-bold" : "font-[550]"
                } ${it.danger ? "text-nt-bad" : "text-nt-ink"}`}
              >
                {it.icon && <Icon name={it.icon} size={15} />}
                {it.dab && <Dab color={it.dab === "none" ? null : it.dab} />}
                <span>{it.label}</span>
                {it.on && <Icon name="check" size={14} className="ml-auto" />}
                {it.hint && <span className="ml-auto pl-3.5 text-xs text-nt-ink3">{it.hint}</span>}
              </button>
            ),
          )}
        </div>
      </ThemedLayer>
    </Portal>
  );
}

// Menu invocation coordinates raised by row context-menus.
export interface MenuState {
  x: number;
  y: number;
  items: MenuItem[];
}
