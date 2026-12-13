import type { ComponentProps } from "react"
// TYPE-ONLY: erased at build, so the lazy `dynamic()` import in ReplayModal still keeps the
// battle engine out of the route's initial bundle (audit S11). Never make this a value import.
import type { Game } from "@boffmedia/tools-battlesim"

/**
 * The player's own input type. `ReplayData` is not exported from the package index, so it is
 * recovered from the component's prop instead of restated (a copy would drift).
 */
export type ReplayData = NonNullable<ComponentProps<typeof Game>["replayData"]>

/**
 * A participant name as it appears on a `|player|` line: `player:<uuid>:<Name>` for a trainer,
 * `npc:<Name>` for a scripted opponent, or a plain name. Mirrors the battlesim's own
 * `getParticipantName`.
 */
export function participantName(raw: string | null | undefined): string {
  const name = (raw ?? "").trim()
  if (!name) return ""
  if (name.includes("player:")) return name.split(":")[2] || name
  if (name.includes("npc:")) return name.split(":")[1] || name
  return name
}

/** The two side names declared by the `|player|p1|…` and `|player|p2|…` lines, raw. */
function playerLines(replay: string): { p1: string; p2: string } {
  const out = { p1: "", p2: "" }
  for (const line of replay.split("\n")) {
    const m = /^\|player\|(p[12])\|([^|]*)/.exec(line.trim())
    if (m) out[m[1] as "p1" | "p2"] = m[2]
  }
  return out
}

/** The name on the `|win|…` line, raw; empty when the battle has no winner line. */
function winLine(replay: string): string {
  for (const line of replay.split("\n")) {
    const m = /^\|win\|(.*)$/.exec(line.trim())
    if (m) return m[1].trim()
  }
  return ""
}

/** 1 or 2 for the side named `winner`, 0 when it matches neither. Compares raw and cleaned names. */
function winnerIndex(winner: string, side1: string, side2: string): number {
  const w = winner.trim()
  if (!w) return 0
  const wc = participantName(w)
  if (w === side1.trim() || wc === participantName(side1)) return 1
  if (w === side2.trim() || wc === participantName(side2)) return 2
  return 0
}

function isoOrNow(value: string | Date | null | undefined): string {
  if (value) {
    const ts = new Date(value).getTime()
    if (Number.isFinite(ts)) return new Date(ts).toISOString()
  }
  return new Date().toISOString()
}

/**
 * The replay a badge was won with, built from the achievement's OWN data — its `replay`
 * transcript and its `team` string — so the player needs no fetch and no battle id.
 * `null` when the achievement recorded no replay (the Ficha then says so instead of showing
 * a button that opens an empty player).
 */
export function replayFromAchievement(a: {
  replay?: string | null
  team?: string | null
  completedAt?: string | Date | null
}): ReplayData | null {
  const replay = (a.replay ?? "").trim()
  if (!replay) return null

  const lines = playerLines(replay)
  const side1 = participantName(lines.p1) || "p1"
  const side2 = participantName(lines.p2) || "p2"

  return {
    side1,
    side2,
    team1: a.team ?? "",
    team2: "",
    replay,
    winner: winnerIndex(winLine(replay), lines.p1, lines.p2),
    createdAt: isoOrNow(a.completedAt),
  }
}

/**
 * A stored replay row (`/achievement/get-replay`, used from SL2) as player input. `winner` is
 * the winner's NAME on the row, turned into the player's 1/2 index; `null` for an empty transcript.
 */
export function replayFromRow(row: {
  side1?: string | null
  side2?: string | null
  team1?: string | null
  team2?: string | null
  replay?: string | null
  winner?: string | number | null
  createdAt?: string | Date | null
}): ReplayData | null {
  const replay = (row.replay ?? "").trim()
  if (!replay) return null

  const raw1 = row.side1 ?? playerLines(replay).p1
  const raw2 = row.side2 ?? playerLines(replay).p2
  const winner = typeof row.winner === "number" ? row.winner : winnerIndex(row.winner ?? "", raw1, raw2)

  return {
    side1: participantName(raw1) || "p1",
    side2: participantName(raw2) || "p2",
    team1: row.team1 ?? "",
    team2: row.team2 ?? "",
    replay,
    winner,
    createdAt: isoOrNow(row.createdAt),
  }
}
