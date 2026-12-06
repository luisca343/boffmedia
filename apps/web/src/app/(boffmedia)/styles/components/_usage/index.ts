import { USAGE_FUNDAMENTOS } from "./usage-fundamentos"
import { USAGE_HERRAMIENTAS } from "./usage-herramientas"
import { USAGE_MH_OTROS } from "./usage-mh-otros"
import { USAGE_PLATAFORMA } from "./usage-plataforma"
import { USAGE_POKEMON } from "./usage-pokemon"
import { USAGE_PRIMITIVAS } from "./usage-primitivas"

// Usage rules for the showcase, as data. Each group map is owned by one chapter group;
// this file owns only the types and the merge. Plain data: no directive, node-importable.

export type ContractRef =
  | "voices"
  | "shape"
  | "heights"
  | "tones"
  | "status"
  | "selection"
  | "stattiles"
  | "alerts"
  | "tables"
  | "forms"
  | "badge"
  | "stepper"
  | "modal"

export interface UsageRule {
  /** A = a component with a contract rule; B = a pattern or specimen with a plain recommendation. */
  tier: "A" | "B"
  /** One or two plain Spanish sentences, printed after the section's lead. */
  text: string
  contract?: ContractRef[]
}

/** `null` marks a foundation section (Tier C): it has no usage entry on purpose. */
export type UsageMap = Record<string, UsageRule | null>

export const USAGE: UsageMap = {
  ...USAGE_PRIMITIVAS,
  ...USAGE_FUNDAMENTOS,
  ...USAGE_PLATAFORMA,
  ...USAGE_HERRAMIENTAS,
  ...USAGE_POKEMON,
  ...USAGE_MH_OTROS,
}

/** `undefined` = no entry yet; `null` = foundation; otherwise the rule. */
export function getUsage(id: string): UsageRule | null | undefined {
  return Object.prototype.hasOwnProperty.call(USAGE, id) ? USAGE[id] : undefined
}
