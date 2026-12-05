/**
 * Pure share-link codec. A tool serialises its state to a string, this module
 * carries that string in the URL fragment (`#s=`) or query (`?s=`), and parses
 * it back. No DOM, no host: the hooks in `use-tool-share.ts` supply the
 * location and the base URL.
 */

export type ShareMode = "hash" | "query";

export const DEFAULT_SHARE_KEY = "s";

/** UTF-8 safe base64url, so a payload can carry any text the tool serialises. */
export function encodeSharePayload(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Inverse of {@link encodeSharePayload}. `null` for anything that is not one. */
export function decodeSharePayload(encoded: string): string | null {
  if (!/^[A-Za-z0-9_-]*$/.test(encoded)) return null;
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** The fragment or query fragment that carries `payload`, e.g. `#s=abc`. */
export function buildShareSuffix(mode: ShareMode, payload: string, key = DEFAULT_SHARE_KEY): string {
  const pair = `${key}=${encodeSharePayload(payload)}`;
  return mode === "hash" ? `#${pair}` : `?${pair}`;
}

/** Reads the payload back out of a location. `null` when absent or malformed. */
export function readSharePayload(
  mode: ShareMode,
  location: { search: string; hash: string },
  key = DEFAULT_SHARE_KEY,
): string | null {
  const source = mode === "hash" ? location.hash : location.search;
  const body = source.replace(/^[#?]/, "");
  if (!body) return null;
  const value = new URLSearchParams(body).get(key);
  if (!value) return null;
  return decodeSharePayload(value);
}

/** Replaces any existing fragment or query on `base` with the share suffix. */
export function composeShareUrl(
  base: string,
  mode: ShareMode,
  payload: string,
  key = DEFAULT_SHARE_KEY,
): string {
  const stem = base.replace(/[#?].*$/, "");
  return stem + buildShareSuffix(mode, payload, key);
}
