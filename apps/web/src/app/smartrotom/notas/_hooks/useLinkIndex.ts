"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRotomRequest } from "@/hooks/useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import type { NoteLinkIndexEntry } from "@boffmedia/shared";
import { extractLinks, linkKey, type LinkIndexEntry } from "../_utils/wikilinks";

const NONE: LinkIndexEntry[] = [];

/**
 * The library's wikilink index (RF-20): ONE request when the library loads, not one per note.
 * It is refetched only when the index can no longer be right:
 *  - after a save whose links differ from what the index holds (`noteSaved`, never per keystroke);
 *  - when a live note has no entry yet (a note created, restored or moved in elsewhere), once per
 *    set of ids so an index that omits a note cannot loop.
 * The last good index is kept while a refetch is in flight or after one fails, so links never
 * flash away. Titles are not in the index: callers join it with the notes list by id.
 */
export function useLinkIndex(noteIds: readonly number[]) {
  const req = useRotomRequest<NoteLinkIndexEntry[]>(DocumentsService.getLinkIndex);
  const last = useRef<LinkIndexEntry[]>(NONE);
  if (req.data) last.current = req.data;
  const index = last.current;

  const refetch = req.refetch;
  const asked = useRef<string>("");
  const idsKey = noteIds.join(",");
  useEffect(() => {
    if (req.isLoading || !noteIds.length) return;
    const known = new Set(index.map((e) => e.id));
    if (noteIds.every((id) => known.has(id))) return;
    if (asked.current === idsKey) return;
    asked.current = idsKey;
    void refetch();
    // `index` is read through its own length/identity; the ids key is the trigger.
  }, [idsKey, req.isLoading, index]);

  /** Call after a successful save with the saved HTML: refetches only if its links changed. */
  const noteSaved = useCallback(
    (id: number, html: string) => {
      const entry = last.current.find((e) => e.id === id);
      const now = new Set(extractLinks(html).map(linkKey));
      const before = new Set((entry?.links ?? []).map(linkKey));
      const same = now.size === before.size && [...now].every((k) => before.has(k));
      if (!same) void refetch();
    },
    [refetch],
  );

  return { index, loading: req.isLoading, failed: !!req.error && index === NONE, refresh: refetch, noteSaved };
}
