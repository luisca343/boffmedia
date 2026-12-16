/** What a group's system row says: the API stores it as JSON in the row's content. */
export type SystemEvent = "renamed" | "added" | "removed" | "left" | "promoted" | "demoted";

export interface SystemLine {
  event: SystemEvent;
  actor: string;
  target?: string;
  name?: string;
}

const EVENTS: ReadonlySet<string> = new Set<SystemEvent>(["renamed", "added", "removed", "left", "promoted", "demoted"]);

/** The event of a system row, or null when the content is old free text or an unknown event. */
export function parseSystemLine(content: string): SystemLine | null {
  if (!content.startsWith("{")) return null;
  try {
    const d = JSON.parse(content) as Partial<SystemLine> | null;
    if (!d || typeof d !== "object" || typeof d.event !== "string" || !EVENTS.has(d.event) || typeof d.actor !== "string" || !d.actor) return null;
    if (d.event !== "renamed" && d.event !== "left" && typeof d.target !== "string") return null;
    if (d.event === "renamed" && typeof d.name !== "string") return null;
    const hasTarget = d.event !== "renamed" && d.event !== "left";
    return { event: d.event as SystemEvent, actor: d.actor, target: hasTarget ? d.target : undefined, name: d.event === "renamed" ? d.name : undefined };
  } catch {
    return null;
  }
}

/**
 * The i18n key (under `chatapp.system`) and values for a system row, or null to fall back to the
 * stored text. «Tú» forms when I am the actor (`.me`) or the one it happened to (`.you`).
 * `nameOf` resolves a uuid to a display name.
 */
export function systemLineText(
  content: string,
  myUuid: string,
  nameOf: (uuid: string) => string,
): { key: string; values: { actor: string; target: string; name: string } } | null {
  const line = parseSystemLine(content);
  if (!line) return null;
  const form = line.actor === myUuid ? "me" : line.target === myUuid ? "you" : "other";
  return {
    key: `${line.event}.${form}`,
    values: { actor: nameOf(line.actor), target: line.target ? nameOf(line.target) : "", name: line.name ?? "" },
  };
}
