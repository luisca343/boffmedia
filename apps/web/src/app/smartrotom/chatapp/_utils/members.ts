import { CHAT_TYPE, type ChatVM } from "../_types/view";

/** How many people «Añadir» offers at once. */
export const ADD_CANDIDATES = 5;

type Roster = Pick<ChatVM, "type" | "members">;

/** Only groups have admins; a member row without a role is a plain member. */
export const isAdminOf = (chat: Roster, uuid: string): boolean =>
  chat.type === CHAT_TYPE.GROUP && chat.members.some((m) => m.uuid === uuid && m.role === "admin");

/** The last admin cannot leave while others remain: the server answers 409, so the panel says it first. */
export function mustNameAdminFirst(chat: Roster, myUuid: string): boolean {
  if (!isAdminOf(chat, myUuid) || chat.members.length < 2) return false;
  return chat.members.filter((m) => m.role === "admin").length === 1;
}

/** People «Añadir» offers: not already in the group, never someone I blocked, at most `max`. */
export function addCandidates<P extends { uuid: string }>(
  people: readonly P[],
  memberUuids: readonly string[],
  blocked: ReadonlySet<string>,
  max = ADD_CANDIDATES,
): P[] {
  const inGroup = new Set(memberUuids);
  return people.filter((p) => !inGroup.has(p.uuid) && !blocked.has(p.uuid)).slice(0, max);
}
