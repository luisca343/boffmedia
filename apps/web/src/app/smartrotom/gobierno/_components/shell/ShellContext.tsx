"use client"

import { createContext, useContext, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { Me } from "../../_types"
import type { Lock } from "../../_utils/locks"

/** What every Boletín screen can ask of the shell: a result flash and a dialog host. */
export type ShellApi = {
  /** One line saying what just happened. There is no undo (Q7). */
  flash: (message: string) => void
  /** Shows a dialog inside `.gb-app` (the kit's variables and phone sheet only reach it there). */
  openDialog: (render: (close: () => void) => ReactNode) => void
  offline: boolean
}

const ShellCtx = createContext<ShellApi | null>(null)
export const ShellProvider = ShellCtx.Provider

export function useShell(): ShellApi {
  const api = useContext(ShellCtx)
  if (!api) throw new Error("useShell must be used inside BoletinShell")
  return api
}

const OPEN: Lock = { off: false, reason: null, why: null }

/**
 * The lock for a citizen action (report, pay, appeal). `gate()` answers only for the rank-table
 * actions `me.actions` lists, which are all staff ones; a citizen action has no rank, so it keeps
 * the same order minus that step: identity, then offline, then the record's own state.
 */
export function citizenLock(
  me: Me | null | undefined,
  opts: { offline?: boolean; money?: boolean; state?: string | null } = {},
): Lock {
  if (!me || !me.uuid) return { off: true, reason: "identity", why: null }
  if (opts.offline && opts.money) return { off: true, reason: "offline", why: null }
  if (opts.state) return { off: true, reason: "state", why: opts.state }
  return OPEN
}

/** Turns a lock into the sentence printed BESIDE its control (never only in a tooltip). */
export function useLockText(): (lock: Lock) => string | null {
  const t = useTranslations("boletin.locks")
  return (lock) => {
    switch (lock.reason) {
      case "identity":
        return t("identity")
      case "offline":
        return t("offlineMoney")
      case "rank":
        return lock.why ?? t("rankGeneric")
      case "state":
        return lock.why
      default:
        return null
    }
  }
}
