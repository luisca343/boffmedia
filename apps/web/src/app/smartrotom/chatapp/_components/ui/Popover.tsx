"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Floating menu surface (composer menus, message actions, quick pickers).
 * Positioned by the consumer; defaults to opening upward from its anchor.
 * Closes on Escape and on a pointerdown outside through `onClose`, falling back to
 * `onMouseLeave` (which also still fires when the pointer leaves); focus returns to the
 * trigger that held it.
 */
export function Popover({
  children,
  className,
  style,
  onMouseLeave,
  onClose,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onMouseLeave?: () => void;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onMouseLeave);
  close.current = onClose ?? onMouseLeave;

  useEffect(() => {
    // The element focused when the menu opened is the trigger (or a neighbour); restore it on close.
    const trigger = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close.current?.();
    };
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close.current?.();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      const active = document.activeElement;
      if (trigger && trigger.isConnected && (!active || active === document.body || ref.current?.contains(active))) trigger.focus();
    };
  }, []);

  return (
    <div
      ref={ref}
      onMouseLeave={onMouseLeave}
      style={style}
      className={cn(
        "absolute bottom-[calc(100%+10px)] z-30 animate-ca-pop rounded-[12px] border border-ca-800 bg-ca-panel p-1.5 shadow-ca-pop",
        className,
      )}
    >
      {children}
    </div>
  );
}

type ItemProps = { children: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">;

/** A row inside a Popover menu. Focusable; the scope focus ring shows on keyboard focus. */
export function PopItem({ className, type = "button", children, ...rest }: ItemProps) {
  return (
    <button
      type={type}
      className={cn(
        "flex w-full items-center gap-3 whitespace-nowrap rounded-ca-md px-3 py-[0.5625rem] text-left transition-colors duration-[120ms] hover:bg-ca-500/[.12] focus-visible:bg-ca-500/[.12] disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
