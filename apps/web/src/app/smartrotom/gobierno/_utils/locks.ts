import type { Me } from "../_types"

/**
 * Why a control is locked. The caller turns the code into text with the `gobierno` i18n catalogue
 * (identity and offline have fixed copy) and shows it BESIDE the control, never only in a tooltip.
 * `rank` carries the server's own sentence in `why`, so the web never restates the rank table.
 */
export type LockReason = "identity" | "offline" | "rank" | "state"

export type Lock = {
  off: boolean
  reason: LockReason | null
  /** The server's rank sentence or the caller's state sentence; null for identity and offline. */
  why: string | null
}

export type GateOptions = {
  /** The server is unreachable. Only matters for money and filing actions. */
  offline?: boolean
  /** The action moves money or files something, so it cannot run offline. */
  money?: boolean
  /** A reason specific to the record (already paid, not yours, window closed...). Lowest priority. */
  state?: string | null
}

const OPEN: Lock = { off: false, reason: null, why: null }

/**
 * Decides whether an action's control is usable, in the order the reasons are shown:
 * no linked Minecraft identity, then offline, then rank (from `me.actions`), then the record's
 * own state. The first reason that applies wins, so a citizen without an account never reads
 * «Reservado a Inspector».
 *
 * `me` still loading counts as no identity: a control must not light up before the server has
 * said what the caller may do.
 */
export function gate(me: Me | null | undefined, key: string, opts: GateOptions = {}): Lock {
  if (!me || !me.uuid) return { off: true, reason: "identity", why: null }
  if (opts.offline && opts.money) return { off: true, reason: "offline", why: null }
  const action = me.actions[key]
  // An action the server does not list is locked: better a dead button than one it will refuse.
  if (!action || !action.ok) return { off: true, reason: "rank", why: action?.why ?? null }
  if (opts.state) return { off: true, reason: "state", why: opts.state }
  return OPEN
}
