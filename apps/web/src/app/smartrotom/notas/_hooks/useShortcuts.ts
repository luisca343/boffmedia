"use client";

import { useEffect, useRef } from "react";

export type ShortcutAction = "search" | "newNote" | "splitToggle" | "back" | "forward" | "escape";

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
}

/**
 * Pure matcher (design logic2.js `onKey`). `inEditable` is true when the key was typed in an
 * input, textarea, select or contenteditable the shortcuts layer does not own: there only the
 * Ctrl/Cmd chords fire, because Esc, Alt Left and Alt Right belong to that field.
 */
export function matchShortcut(e: KeyLike, inEditable = false): ShortcutAction | null {
  if (e.repeat) return null;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (mod && !e.altKey && k === "k") return "search";
  if (mod && e.altKey && k === "n") return "newNote";
  if (mod && !e.altKey && e.key === "\\") return "splitToggle";
  if (inEditable) return null;
  if (k === "escape" && !mod && !e.altKey) return "escape";
  if (e.altKey && !mod && k === "arrowleft") return "back";
  if (e.altKey && !mod && k === "arrowright") return "forward";
  return null;
}

/** Fields that own their keys. Mark a field with `data-nt-keys` to let the shortcuts layer in. */
export function isOwnedEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return false;
  if (el.closest("[data-nt-keys]")) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export type ShortcutHandlers = Partial<Record<ShortcutAction, () => void>>;

/**
 * One keydown listener on the `.nt-app` root (pass the element from `useLayoutMode().rootRef`'s
 * state or a ref). Handlers are read through a ref so they can change without re-binding.
 * A handler that exists for the matched action also gets preventDefault.
 */
export function useShortcuts(root: HTMLElement | null, handlers: ShortcutHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!root) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const action = matchShortcut(e, isOwnedEditable(e.target));
      if (!action) return;
      const run = ref.current[action];
      if (!run) return;
      e.preventDefault();
      run();
    };
    root.addEventListener("keydown", onKeyDown);
    return () => root.removeEventListener("keydown", onKeyDown);
  }, [root]);
}
