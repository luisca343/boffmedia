"use client"

import { useCallback, useSyncExternalStore } from "react"

import { useLocale } from "./i18n"

/**
 * Host-injected name localisation.
 *
 * The package has no Spanish data for abilities, items or moves and cannot
 * import it from a host (`apps/web` owns the locale JSON). A host that has some
 * registers a resolver; a host that does not (desktop today) leaves it unset
 * and every name stays in English. `subscribe` lets a host that loads its data
 * lazily tell mounted components to re-render once it arrives.
 */
export type LocalizedNameKind = "ability" | "item" | "move";

export interface NameResolver {
  /** `id` is the Showdown id (lowercase, letters and digits only). Return
   *  `undefined` for "no translation": the English name is shown. */
  localizeName(kind: LocalizedNameKind, id: string, locale: string): string | undefined;
  subscribe?(onChange: () => void): () => void;
}

let resolver: NameResolver | null = null;
let version = 0;
const listeners = new Set<() => void>();

export function configureNameResolver(next: NameResolver | null): void {
  resolver = next;
  version++;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const off = resolver?.subscribe?.(() => {
    version++;
    cb();
  });
  return () => {
    listeners.delete(cb);
    off?.();
  };
}

const getVersion = () => version;

export const toShowdownId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** `localize(kind, englishName)` → the host's translation, else the input. */
export function useLocalizeName(): (kind: LocalizedNameKind, name: string) => string {
  const locale = useLocale();
  const v = useSyncExternalStore(subscribe, getVersion, getVersion);
  return useCallback(
    (kind, name) => {
      if (!resolver || !name || name === "None") return name;
      return resolver.localizeName(kind, toShowdownId(name), locale) ?? name;
    },
    // `v` is the cache key: it changes when the resolver or its data does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, v],
  );
}
