"use client";

/**
 * Named saved configurations for one tool, persisted through `toolDb` so they
 * survive a reload and (on desktop) a webview cache clear.
 *
 * Collections are scoped by the tool id (the db namespace) and the `key` you
 * pass, so one tool can keep several kinds of saves apart.
 */

import { useCallback, useEffect, useState } from "react";

import { hasToolHost, toolDb } from "./host";
import { makeSaveId, normalizeSaveName, renameSave, sortSaves, type SavedConfig } from "./saves";

export interface ToolSaves<T> {
  saves: SavedConfig<T>[];
  /** False until the first read from storage has settled. */
  ready: boolean;
  /** Saves `value` under `name` (blank becomes `fallback`). Resolves the new id. */
  save(name: string, value: T, fallback?: string): Promise<string>;
  /** The saved value, or null when the id is unknown. */
  load(id: string): Promise<T | null>;
  rename(id: string, name: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function useToolSaves<T>(toolId: string, key: string): ToolSaves<T> {
  const [saves, setSaves] = useState<SavedConfig<T>[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!hasToolHost()) {
      setReady(true);
      return;
    }
    const docs = await toolDb(toolId).list<SavedConfig<T>>(key);
    setSaves(sortSaves(docs.map((d) => d.value)));
    setReady(true);
  }, [toolId, key]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const save = useCallback(
    async (name: string, value: T, fallback = "Untitled") => {
      const now = Date.now();
      const id = makeSaveId(now);
      const entry: SavedConfig<T> = { id, name: normalizeSaveName(name, fallback), value, updatedAt: now };
      await toolDb(toolId).put(key, id, entry);
      await refresh();
      return id;
    },
    [toolId, key, refresh],
  );

  const load = useCallback(
    async (id: string) => {
      const entry = await toolDb(toolId).get<SavedConfig<T>>(key, id);
      return entry ? entry.value : null;
    },
    [toolId, key],
  );

  const rename = useCallback(
    async (id: string, name: string) => {
      const entry = await toolDb(toolId).get<SavedConfig<T>>(key, id);
      if (!entry) return;
      await toolDb(toolId).put(key, id, { ...entry, name: normalizeSaveName(name, entry.name) });
      setSaves((prev) => renameSave(prev, id, normalizeSaveName(name, entry.name), Date.now()));
      await refresh();
    },
    [toolId, key, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      await toolDb(toolId).remove(key, id);
      await refresh();
    },
    [toolId, key, refresh],
  );

  return { saves, ready, save, load, rename, remove };
}
