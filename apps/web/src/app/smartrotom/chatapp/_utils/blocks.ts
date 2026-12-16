import type { PeopleGroup } from "../_hooks/usePeople";
import type { MsgVM } from "../_types/view";

/**
 * The newest message a player wrote in the loaded rows (oldest first): the one «Denunciar jugador»
 * reports. Rows still sending or failed, system rows and call cards have no server message to report.
 */
export function latestFrom(rows: readonly MsgVM[], uuid: string): MsgVM | null {
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r.uuid === uuid && r.id != null && !r.send && r.type !== "system" && r.type !== "call") return r;
  }
  return null;
}

/** Gente without the players I blocked: counts follow, empty groups go. */
export function withoutBlocked(groups: readonly PeopleGroup[], blocked: ReadonlySet<string>): PeopleGroup[] {
  if (blocked.size === 0) return [...groups];
  return groups
    .map((g) => {
      const people = g.people.filter((p) => !blocked.has(p.uuid));
      return { ...g, people, count: people.length };
    })
    .filter((g) => g.count > 0);
}
