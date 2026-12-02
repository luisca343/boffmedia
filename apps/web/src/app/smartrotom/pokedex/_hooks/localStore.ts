"use client"

import { useSyncExternalStore } from "react"

/**
 * A tiny localStorage-backed external store for per-browser Pokédex preferences
 * (favourites, recently viewed, the collapsed rail).
 *
 * - `useSyncExternalStore` with a server snapshot of `fallback`, so SSR and the
 *   hydration pass agree and the stored value lands right after — no mismatch.
 * - Same-tab writes notify every subscriber; other tabs sync through the
 *   `storage` event.
 * - Storage that throws (private mode, blocked site data) degrades to an
 *   in-memory value for the session instead of breaking the page.
 */
export type LocalStore<T> = {
  use: () => T
  get: () => T
  set: (next: T | ((prev: T) => T)) => void
}

export function createLocalStore<T>(key: string, fallback: T, parse: (raw: unknown) => T): LocalStore<T> {
  const listeners = new Set<() => void>()
  let cachedRaw: string | null | undefined
  let cachedValue: T = fallback
  let memoryOnly = false

  const get = (): T => {
    if (typeof window === "undefined" || memoryOnly) return cachedValue
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(key)
    } catch {
      return cachedValue
    }
    if (raw === cachedRaw) return cachedValue
    cachedRaw = raw
    try {
      cachedValue = raw === null ? fallback : parse(JSON.parse(raw))
    } catch {
      cachedValue = fallback
    }
    return cachedValue
  }

  const emit = () => listeners.forEach((listener) => listener())

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) listener()
    }
    window.addEventListener("storage", onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener("storage", onStorage)
    }
  }

  const set = (next: T | ((prev: T) => T)) => {
    const value = typeof next === "function" ? (next as (prev: T) => T)(get()) : next
    const raw = JSON.stringify(value)
    cachedValue = value
    cachedRaw = raw
    try {
      window.localStorage.setItem(key, raw)
    } catch {
      memoryOnly = true
    }
    emit()
  }

  const getServerSnapshot = () => fallback
  const use = () => useSyncExternalStore(subscribe, get, getServerSnapshot)

  return { use, get, set }
}
