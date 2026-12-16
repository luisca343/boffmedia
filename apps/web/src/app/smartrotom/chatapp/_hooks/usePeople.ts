"use client";
import { useMemo } from "react";
import { useGetAllUsers } from "@/hooks/users/useGetAllUsers";
import { usePresenceStore, type PresenceStatus } from "../_stores/usePresenceStore";

export interface Person {
  uuid: string;
  username: string;
  presence: PresenceStatus;
}

export type PeopleGroupId = "ingame" | "online" | "offline";

export interface PeopleGroup {
  id: PeopleGroupId;
  /** Number of people in the group (after the name filter). */
  count: number;
  people: Person[];
}

const ORDER: PeopleGroupId[] = ["ingame", "online", "offline"];

/** Pure grouping, exported for tests. Groups with no people are omitted. */
export function groupPeople(
  users: ReadonlyArray<{ uuid: string; username: string }>,
  byUuid: Record<string, PresenceStatus>,
  myUuid: string | undefined,
  query: string,
): PeopleGroup[] {
  const q = query.trim().toLowerCase();
  const buckets: Record<PeopleGroupId, Person[]> = { ingame: [], online: [], offline: [] };
  for (const u of users) {
    if (u.uuid === myUuid) continue;
    if (q && !u.username.toLowerCase().includes(q)) continue;
    const presence = byUuid[u.uuid] ?? "offline";
    buckets[presence].push({ uuid: u.uuid, username: u.username, presence });
  }
  return ORDER.filter((id) => buckets[id].length > 0).map((id) => ({
    id,
    count: buckets[id].length,
    people: buckets[id].sort((a, b) => a.username.localeCompare(b.username)),
  }));
}

/**
 * Gente directory: every player grouped Jugando ahora / En línea / Desconectados (labels by the
 * caller through next-intl, keyed by `id`). Self excluded, filtered by name.
 */
export function usePeople(myUuid: string | undefined, query = "") {
  const { users, isLoading, error, refetch } = useGetAllUsers();
  const byUuid = usePresenceStore((s) => s.byUuid);
  const groups = useMemo(
    () => groupPeople((users as { uuid: string; username: string }[] | null | undefined) ?? [], byUuid, myUuid, query),
    [users, byUuid, myUuid, query],
  );
  return { groups, total: groups.reduce((n, g) => n + g.count, 0), isLoading, error, refetch };
}
