import { toAccessMap } from "@boffmedia/tool-access";
import type { ToolAccessEntry, ToolAccessMap, ToolAccessState, ToolId } from "@boffmedia/tool-access";
import { apiAuthedAutoPATCH, apiGET } from "../../http/boff-client";
import { orThrow } from "../../http/core";

export const TOOL_ACCESS_TAG = "tool-access";

const TIMEOUT_MS = 2000;

// Survives only within one server instance; covers the window right after a
// cache purge or a cold start when the API is unreachable.
let lastKnownGood: ToolAccessEntry[] | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("tool access timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/** Public access list; null means "unknown", which resolves to catalog defaults. */
export async function getToolAccessEntries(): Promise<ToolAccessEntry[] | null> {
  try {
    const res = await withTimeout(
      apiGET<ToolAccessEntry[]>("/tools/access", { revalidate: 60, tags: [TOOL_ACCESS_TAG] }),
      TIMEOUT_MS,
    );
    if (res.success && Array.isArray(res.data)) {
      lastKnownGood = res.data;
      return res.data;
    }
  } catch {
    // fall through to the last known good list
  }
  return lastKnownGood;
}

export async function getToolAccessMap(): Promise<ToolAccessMap | null> {
  const entries = await getToolAccessEntries();
  return entries ? toAccessMap(entries) : null;
}

/** Admin list: never cached, so a just-saved change is visible immediately. */
export async function listToolAccessFresh(): Promise<ToolAccessEntry[]> {
  return orThrow(apiGET<ToolAccessEntry[]>("/tools/access", { cache: "no-store" }));
}

/**
 * Client-side refresh of the public map (no Next cache options, so it is safe
 * from the browser). Feeds the provider's TanStack query.
 */
export async function fetchToolAccessMap(): Promise<ToolAccessMap> {
  return toAccessMap(await listToolAccessFresh());
}

export async function updateToolAccess(toolId: ToolId, state: ToolAccessState): Promise<ToolAccessEntry> {
  return orThrow(apiAuthedAutoPATCH<ToolAccessEntry>(`/tools/access/${toolId}`, { state }));
}
