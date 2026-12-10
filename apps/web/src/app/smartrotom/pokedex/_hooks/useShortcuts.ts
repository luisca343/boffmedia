"use client"

import { createLocalStore } from "./localStore"

export type ShortcutsSetting = "on" | "off"

/** Anything but a stored "off" is on: the shortcuts are the default and a bad value must not strand the player. */
export function parseShortcuts(raw: unknown): ShortcutsSetting {
  return raw === "off" ? "off" : "on"
}

/** The «Atajos de una tecla» switch of Teclas: 1–5, / and ? only. Ctrl/Cmd+K is never switched off. */
export const shortcutsStore = createLocalStore<ShortcutsSetting>("pk-dex:shortcuts", "on", parseShortcuts)

export function useShortcuts(): [boolean, (on: boolean) => void] {
  return [shortcutsStore.use() === "on", (on) => shortcutsStore.set(on ? "on" : "off")]
}
