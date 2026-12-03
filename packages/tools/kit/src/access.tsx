"use client";

/**
 * Per-viewer tool access, as a React context.
 *
 * Hosts own the data (web reads the API at layout level, desktop caches it);
 * this module only carries `{ access, roles }` to whatever needs to filter,
 * including package UIs that have no host routing. Absent provider or absent
 * map means catalog defaults, the same fail-closed floor the resolver uses.
 */

import { canViewerAccessTool } from "@boffmedia/tool-access";
import type { ToolAccessMap } from "@boffmedia/tool-access";
import { createContext, createElement, useContext, useMemo, type ReactNode } from "react";

export interface ToolAccessView {
  /** OWN access state per tool; null/undefined = catalog defaults. */
  access?: ToolAccessMap | null;
  /** Viewer roles; undefined while unresolved (hides staff tools). */
  roles?: string[];
}

export const ToolAccessContext = createContext<ToolAccessView>({});

export function ToolAccessProvider({
  access,
  roles,
  children,
}: ToolAccessView & { children?: ReactNode }) {
  const value = useMemo(() => ({ access, roles }), [access, roles]);
  return createElement(ToolAccessContext.Provider, { value }, children);
}

export function useToolAccessView(): ToolAccessView {
  return useContext(ToolAccessContext);
}

export function useIsToolAccessible(id: string): boolean {
  const { access, roles } = useContext(ToolAccessContext);
  return canViewerAccessTool(id, { access, roles });
}
