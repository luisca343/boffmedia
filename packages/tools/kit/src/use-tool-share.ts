"use client";

/**
 * Share-link hook. Serialises tool state into the URL fragment or query and
 * reads it back on load.
 *
 * There is no router capability on `ToolHost` yet, so the URL is reached
 * through a {@link ToolLocation} adapter. Web tools get the browser default
 * when no adapter is passed; a desktop host must pass one (its memory router,
 * or a no-op when the shell has no address bar) — otherwise reads return null
 * and writes do nothing, which is the honest degradation.
 */

import { useMemo } from "react";

import { publicSiteUrl } from "./host";
import { composeShareUrl, DEFAULT_SHARE_KEY, readSharePayload, type ShareMode } from "./share-url";

export interface ToolLocation {
  search: string;
  hash: string;
  /** Full current URL, used as the base when a host has no public site url. */
  href(): string;
  /** Replace the current entry without adding history. */
  replace(url: string): void;
}

export interface ToolShareOptions {
  mode: ShareMode;
  /** Site path of the tool, e.g. `/pokemon/vgc`. Resolved through `siteUrl`. */
  path: string;
  /** Parameter name. Defaults to `s`. */
  key?: string;
  location?: ToolLocation;
}

export interface ToolShareLink<T> {
  /** The state carried by the current URL, or null. */
  read(): T | null;
  /** Writes the state into the current URL without navigating. */
  write(state: T): void;
  /** Absolute URL for `state`, openable by someone else. */
  shareUrl(state: T): string;
  /** Copies the share URL. False when the platform has no clipboard. */
  copy(state: T): Promise<boolean>;
}

/** Browser default. Returns null where there is no window, so SSR and tests
 *  degrade instead of throwing. */
function browserLocation(): ToolLocation | null {
  if (typeof window === "undefined") return null;
  return {
    get search() {
      return window.location.search;
    },
    get hash() {
      return window.location.hash;
    },
    href: () => window.location.href,
    replace: (url) => window.history.replaceState(window.history.state, "", url),
  };
}

export function useToolShareLink<T>(
  serialize: (state: T) => string,
  parse: (raw: string) => T | null,
  options: ToolShareOptions,
): ToolShareLink<T> {
  const { mode, path, key = DEFAULT_SHARE_KEY, location: adapter } = options;

  return useMemo<ToolShareLink<T>>(() => {
    const loc = adapter ?? browserLocation();

    const read = () => {
      if (!loc) return null;
      const raw = readSharePayload(mode, { search: loc.search, hash: loc.hash }, key);
      if (raw === null) return null;
      try {
        return parse(raw);
      } catch {
        return null;
      }
    };

    const base = () => {
      // Absolute and public: a share link is opened in someone else's browser.
      return publicSiteUrl(path);
    };

    const shareUrl = (state: T) => composeShareUrl(base(), mode, serialize(state), key);

    return {
      read,
      write(state: T) {
        if (!loc) return;
        const current = loc.href();
        const next = composeShareUrl(current, mode, serialize(state), key);
        if (next !== current) loc.replace(next);
      },
      shareUrl,
      async copy(state: T) {
        const url = shareUrl(state);
        const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
        if (!clipboard?.writeText) return false;
        try {
          await clipboard.writeText(url);
          return true;
        } catch {
          return false;
        }
      },
    };
    // Identity follows the location adapter and the URL-shaping options.
  }, [adapter, mode, path, key]);
}
