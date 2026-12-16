"use client";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Ic, type IconName } from "./Icon";

/**
 * The redesigned floating menu (`.menu` in chatapp.css, positioned by its container).
 * role="menu" for actions, role="group" for the quick reactions. Closes on Escape and on a pointer
 * press outside, and hands focus back to the control that opened it.
 */
export function Menu({
  children,
  onClose,
  label,
  role = "menu",
  className,
}: {
  children: ReactNode;
  onClose: () => void;
  label?: string;
  role?: "menu" | "group";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close.current();
    };
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        // A press on the control that toggles this menu is handled by that control.
        const opener = (e.target as HTMLElement | null)?.closest?.("[aria-expanded]");
        if (!opener) close.current();
      }
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
      if (trigger && trigger.isConnected && trigger !== document.body) trigger.focus?.();
    };
  }, []);

  return (
    <div ref={ref} className={cn("menu", className)} role={role} aria-label={label}>
      {children}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  sub,
  big,
  className,
  ...rest
}: { icon?: IconName; sub?: string; big?: boolean } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & { children: ReactNode }) {
  return (
    <button type="button" role="menuitem" className={className} {...rest}>
      {icon && <Ic name={icon} className={big ? undefined : "s"} />}
      {sub ? (
        <span>
          {children}
          <span className="sub">{sub}</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
}
