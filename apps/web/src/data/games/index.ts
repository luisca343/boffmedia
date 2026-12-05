import { pokemon } from "./pokemon";
import { mhwilds } from "./mhwilds";
import { otros } from "./otros";
import { minecraft } from "./minecraft";
import { hytale } from "./hytale";
import { canViewerAccessTool } from "@boffmedia/tool-access";
import type { ToolAccessMap } from "@boffmedia/tool-access";
import type { ToolManifest } from "@boffmedia/tool-kit";
import { getWebManifest, isWebSupported } from "../tool-catalog";
import type { UserRole } from "@boffmedia/shared/roles";
import type { GameEntry, GameEntrySource, LandingCardConfig, ToolEntry } from "./types";

export type { GameEntry, GameEntrySource, ToolEntry, CategoryEntry, LandingCardConfig, ExternalLinkEntry } from "./types";

const sources: Record<string, GameEntrySource> = { pokemon, mhwilds, otros, minecraft, hytale };

/**
 * Fold manifest identity into the web entries: label and `requiredRoles` come
 * from the kit manifest (the one the desktop lists from), so the web cannot
 * disagree with it. An entry without a manifest (link-only, tcgpocket
 * sub-screens) must name its own label.
 */
function resolveGame(game: GameEntrySource): GameEntry {
  return {
    ...game,
    categories: game.categories.map((category) => ({
      ...category,
      tools: category.tools.map((tool): ToolEntry => {
        const manifest = getWebManifest(tool.toolId);
        const nameKey = manifest?.titleKey ?? tool.nameKey;
        if (!nameKey) throw new Error(`Tool entry "${game.slug}/${tool.key}" has neither a manifest nor a nameKey`);
        // `listRoles` (kit manifest, listing-only) is folded in here so the
        // entry-level role list — which the route check (`canViewToolServer`)
        // and every listing read — keeps exactly the rule it always had.
        const roles = [
          ...new Set([...(manifest?.requiredRoles ?? []), ...(manifest?.listRoles ?? [])]),
        ] as UserRole[];
        return {
          ...tool,
          nameKey,
          requiredRoles: roles.length ? roles : undefined,
        };
      }),
    })),
  };
}

const registry: Record<string, GameEntry> = Object.fromEntries(
  Object.entries(sources).map(([slug, game]) => [slug, resolveGame(game)]),
);

/** The kit manifest behind a registry entry, when it has one. */
export function getEntryManifest(entry: ToolEntry): ToolManifest | undefined {
  return getWebManifest(entry.toolId);
}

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
  // A tool whose manifest needs a capability the web host lacks is not offered
  // here: it would list, then fail at click time.
  const manifest = getEntryManifest(entry);
  if (manifest && !isWebSupported(manifest)) return false;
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

export type LandingItem = LandingCardConfig & { key: string; href: string; toolId?: string };

/** The landing cards for a hub. `view` filters role-gated and access-gated
 *  tools out — see {@link toolsVisibleTo}; an empty view is the safe default. */
export function getLandingItems(
  slug: string,
  view: ToolAccessView = {},
): LandingItem[] {
  const game = registry[slug];
  if (!game) return [];

  const items: LandingItem[] = [];

  for (const category of game.categories) {
    const visibleTools = toolsVisibleTo(category.tools, view);
    // A category card targets a tool: drop it when that tool is hidden or when
    // none of the category's tools remain visible.
    const categoryVisible =
      (!category.toolId || canViewerAccessTool(category.toolId, view)) &&
      (category.tools.length === 0 || visibleTools.length > 0);
    if (category.landing && categoryVisible) {
      items.push({ key: category.key, href: category.href ?? "", toolId: category.toolId, ...category.landing });
    }
    for (const tool of visibleTools) {
      if (tool.landing) {
        items.push({ key: tool.key, href: tool.href, toolId: tool.toolId, ...tool.landing });
      }
    }
  }

  return items;
}
