import type { CSSProperties } from "react"
import type { QuestData } from "../_types"
import { characterKey } from "./quests"

/**
 * One giver's stationery (D7, A8): the stock's tint, the letterhead printed across its head, the
 * giver's seal colour (wax, margin rule, perforation or dog-ear, by paper type) and the ink the
 * letterhead is set in. It is laid over the paper type and never replaces it (B-81); a giver
 * without a row writes on the plain paper (B-82).
 *
 * All three colours are opaque hex so the contrast can be checked by hand: `ink` on `tint`
 * and `seal` on `tint`, which only get darker once the tint is multiplied into the paper.
 */
export interface Stationery {
  /** The stock's tint, multiplied into the paper so ruled lines and texture show through. */
  tint: string
  /** The letterhead text. 9.8:1 on its tint for both rows (RF-14 asks 4.5:1). */
  ink: string
  /** The giver's seal colour, on a non-text shape of the paper (RF-14 asks 3:1 on the paper). */
  seal: string
  /** Key under `misiones.stationery` in the locales. */
  letterhead: "guardian" | "acreedor"
}

const GUARDIAN: Stationery = { tint: "#D5DFE3", ink: "#1D3144", seal: "#4A6580", letterhead: "guardian" }
const ACREEDOR: Stationery = { tint: "#E8D5E4", ink: "#4A1A47", seal: "#7A2E72", letterhead: "acreedor" }

/**
 * The table, keyed by personaje key (A8): `d<dialogId>` here because a quest carries only the
 * dialog it points at, never an entity uuid, and the quest server's NPCs are many entities per giver
 * (the Acreedor stands in sixteen places). The ids are the dev server's dialogs named
 * «Guardian | …» and «Acreedor | …». Dialogs 6 and 7 («Guardian | Grupo» and «Abajo?») are placed on
 * the Acreedor's entities as well, so they belong to neither row until the owner says which.
 * Nothing here is matched by name.
 */
export const STATIONERY: Readonly<Record<string, Stationery>> = {
  d4: GUARDIAN,
  d5: GUARDIAN,
  d11: GUARDIAN,
  d12: GUARDIAN,
  d13: GUARDIAN,
  d14: GUARDIAN,
  d8: ACREEDOR,
  d9: ACREEDOR,
  d10: ACREEDOR,
}

/** The row for a quest's giver, or null (the default letter). */
export function stationeryFor(quest: Pick<QuestData, "dialogId">): Stationery | null {
  if (typeof quest.dialogId !== "number") return null
  return Object.hasOwn(STATIONERY, characterKey(quest.dialogId)) ? STATIONERY[characterKey(quest.dialogId)] : null
}

/** The custom properties the `ms-mb*` classes read. */
export function stationeryVars(row: Stationery): CSSProperties {
  return { "--mb-tint": row.tint, "--mb-ink": row.ink, "--mb-seal": row.seal } as CSSProperties
}
