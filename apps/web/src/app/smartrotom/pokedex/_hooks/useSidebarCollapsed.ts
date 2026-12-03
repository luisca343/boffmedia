"use client"

import { useCallback } from "react"
import { createLocalStore } from "./localStore"

const collapsedStore = createLocalStore<boolean>("pk-dex:sidebar-collapsed", false, (raw) => raw === true)

/** The Pokédex sidebar's rail mode, persisted per browser. Expanded on the server. */
export function useSidebarCollapsed(): [boolean, () => void] {
  const collapsed = collapsedStore.use()
  const toggle = useCallback(() => collapsedStore.set((prev) => !prev), [])
  return [collapsed, toggle]
}
