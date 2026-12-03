import { pokemon } from "./pokemon";
import { mhwilds } from "./mhwilds";
import { otros } from "./otros";
import { minecraft } from "./minecraft";
import { hytale } from "./hytale";
import { canViewerAccessTool } from "@boffmedia/tool-access";
import type { ToolAccessMap } from "@boffmedia/tool-access";
import type { GameEntry, LandingCardConfig, ToolEntry } from "./types";

export type { GameEntry, ToolEntry, CategoryEntry, LandingCardConfig, ExternalLinkEntry } from "./types";

const registry: Record<string, GameEntry> = { pokemon, mhwilds, otros, minecraft, hytale };

export function getGameEntry(slug: string): GameEntry | undefined {
  return registry[slug];
}

/** Who is looking: their roles and the current own-access map (null = defaults). */
export interface ToolAccessView {
  roles?: readonly string[];
  access?: ToolAccessMap | null;
}

/**
 * Registry keys that carry no `toolId` on purpose: links into other sections
 * (the SmartRotom Pokédex) that tool access does not gate. The consistency test
 * enforces that nothing else is missing a `toolId`.
 */
export const LINK_ONLY_TOOL_KEYS: readonly string[] = ["pokedex"];

/**
 * Whether one entry should be SHOWN to `view`: the `requiredRoles` rule (a
 * role-gated tool is hidden with no roles — signed out or session still loading
 * — so an admin card never flashes at everyone) AND tool access.
 */
export function isToolEntryVisible(entry: ToolEntry, view: ToolAccessView): boolean {
  if (entry.requiredRoles?.length && !entry.requiredRoles.some((role) => view.roles?.includes(role))) {
    return false;
  }
  return !entry.toolId || canViewerAccessTool(entry.toolId, view);
}

/**
 * The tools a viewer should be SHOWN — see `ToolEntry.requiredRoles` and the
 * tool-access catalog. Every listing surface goes through this one predicate.
 */
export function toolsVisibleTo(tools: ToolEntry[], view: ToolAccessView): ToolEntry[] {
  return tools.filter((tool) => isToolEntryVisible(tool, view));
}

/** One tool entry by (hub slug, key). */
export function getToolEntry(slug: string, key: string): ToolEntry | undefined {
  return registry[slug]?.categories.flatMap((c) => c.tools).find((tool) => tool.key === key);
}

/** One tool entry by access-catalog id, across every hub. */
export function findToolEntryById(id: string): ToolEntry | undefined {
  for (const game of Object.values(registry)) {
    for (const category of game.categories) {
      const hit = category.tools.find((tool) => tool.toolId === id);
      if (hit) return hit;
    }
  }
  return undefined;
}

/**
 * Resolve a tool/category `href` from the registry by (hub slug, key) so callers
 * never hand-write tool routes. Returns "" if the slug/key is unknown —
 * prefer a compile-time-known key so a bad reference surfaces as a dead link.
 *
 * Route shape only: it does NOT consult tool access, so a disabled tool still
 * resolves. Use {@link isToolEntryVisible} / {@link toolsVisibleTo} to decide
 * whether to show a link.
 */
export function getToolHref(slug: string, key: string): string {
  const game = registry[slug];
  if (!game) return "";
  for (const category of game.categories) {
    if (category.key === key) return category.href ?? "";
    for (const tool of category.tools) {
      if (tool.key === key) return tool.href;
    }
  }
  return "";
}

/** The landing cards for a hub. `view` filters role-gated and access-gated
 *  tools out — see {@link toolsVisibleTo}; an empty view is the safe default. */
export function getLandingItems(
  slug: string,
  view: ToolAccessView = {},
): Array<LandingCardConfig & { key: string; href: string }> {
  const game = registry[slug];
  if (!game) return [];

  const items: Array<LandingCardConfig & { key: string; href: string }> = [];

  for (const category of game.categories) {
    const visibleTools = toolsVisibleTo(category.tools, view);
    // A category card targets a tool: drop it when that tool is hidden or when
    // none of the category's tools remain visible.
    const categoryVisible =
      (!category.toolId || canViewerAccessTool(category.toolId, view)) &&
      (category.tools.length === 0 || visibleTools.length > 0);
    if (category.landing && categoryVisible) {
      items.push({ key: category.key, href: category.href ?? "", ...category.landing });
    }
    for (const tool of visibleTools) {
      if (tool.landing) {
        items.push({ key: tool.key, href: tool.href, ...tool.landing });
      }
    }
  }

  return items;
}
