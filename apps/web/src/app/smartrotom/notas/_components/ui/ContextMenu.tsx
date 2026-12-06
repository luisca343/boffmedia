"use client";

import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Portal } from "./Portal";
import { ThemedLayer } from "./ThemedLayer";
import { Icon, type IconName } from "./Icon";

export interface MenuItem {
  icon?: IconName;
  label?: string;
  onClick?: () => void;
  danger?: boolean;
  sep?: boolean;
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

  return (
    <Portal>
      <ThemedLayer>
        <div
          ref={menu}
          role="menu"
          className="fixed z-[300] min-w-[11.875rem] animate-in fade-in zoom-in-95 overflow-hidden rounded-nt-md border border-nt-border-2 bg-nt-panel p-1.5 shadow-[0_18px_50px_-12px_rgba(0,0,0,.7)]"
          style={{ left: Math.min(x, (typeof window !== "undefined" ? window.innerWidth : 9999) - 210), top: y }}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={onKeyDown}
        >
          {items.map((it, i) =>
            it.sep ? (
              <div key={i} role="separator" className="my-1.5 h-px bg-nt-border" />
            ) : (
              <button
                key={i}
                type="button"
                role="menuitem"
                onClick={() => {
                  it.onClick?.();
                  onClose();
                }}
                className={`flex w-full items-center gap-2.5 rounded-nt-sm px-2.5 py-2 text-[0.8125rem] transition-colors ${
                  it.danger
                    ? "text-nt-bad hover:bg-nt-bad/10 focus-visible:bg-nt-bad/10 [[data-theme=light]_&]:text-red-700"
                    : "text-nt-fg-muted hover:bg-nt-hover hover:text-nt-fg focus-visible:bg-nt-hover focus-visible:text-nt-fg"
                }`}
              >
                {it.icon && <Icon name={it.icon} size={15} />}
                {it.label}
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
