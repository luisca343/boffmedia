import type { IconName } from "@boffmedia/ui"
import type { ToolId } from "@boffmedia/tool-access"
import type { UserRole } from "@boffmedia/shared/roles"

export interface LandingCardConfig {
  /** Artwork for the landing/featured area; it is not automatically used on tool cards. */
  icon: string;
  /** Optional custom icon shared by the landing card, sidebar, and top tools navigation. */
  iconSrc?: string;
  fallbackIcon: IconName;
  fallbackIconColor: string;
  color: string;
  features: string[];
  featured?: boolean;
  heroImage?: string;
}

export interface ToolEntry {
  key: string;
  /**
   * Access-catalog id (`@boffmedia/tool-access`), which is also the kit manifest
   * id. Every entry carries one except the link-only keys in
   * `LINK_ONLY_TOOL_KEYS` (links into other sections), which are never hidden by
   * tool access.
   *
   * Identity — title, description, "new", search keywords, `requiredRoles`,
   * required host capabilities — lives in the manifest
   * (`packages/tools/*\/src/tools.ts`) and is resolved once in `./index`. This
   * file only keeps what has no meaning on desktop: the web route, landing art,
   * sidebar icon and layout.
   */
  toolId?: ToolId;
  /** i18n key of the label. Resolved from the manifest title when the entry has one. */
  nameKey: string;
  href: string;
  sidebarIcon: IconName;
  /** Default true. Set false for tools shown on the landing page but not in the sidebar. */
  showInSidebar?: boolean;
  /**
   * Render this tool without the shell's content padding (full-bleed canvas).
   * `true` covers the tool's whole subtree; a number bleeds only routes at
   * least that many path segments below `href` (e.g. 2 → session/match views).
   */
  bleed?: boolean | number;
  /**
   * Roles a viewer must hold for this tool to be LISTED — any one of them is
   * enough; absent (the normal case) means everybody sees it.
   *
   * Listing, and only listing: the API behind the tool carries its own role
   * guard and refuses an unauthorised caller whether or not the card was ever
   * drawn. What this buys is a hub that does not advertise a door nobody can
   * open. Deliberately NOT applied to the route-shape lookups (`getToolHref`,
   * the shell's bleed resolution) — someone who reaches the page anyway should
   * still get the right layout and the API's refusal, not a broken screen.
   *
   * Resolved from `ToolManifest.requiredRoles` in `@boffmedia/tool-kit` — the
   * same decision the launcher's grid uses. Never set it by hand on an entry
   * that has a manifest.
   */
  requiredRoles?: UserRole[];
  landing?: LandingCardConfig;
}

export interface CategoryEntry {
  key: string;
  /** Set when the category's own href/landing card targets a gated tool. */
  toolId?: ToolId;
  nameKey: string;
  href?: string;
  /** If the whole category appears as a single card on the game's landing page. */
  landing?: LandingCardConfig;
  tools: ToolEntry[];
}

export interface ExternalLinkEntry {
  key: string;
  href: string;
  desc?: string;
}

export interface GameEntry {
  slug: string;
  nameKey: string;
  /** Small icon used in the sidebar header. */
  icon: string;
  /** Larger logo used on the landing page. */
  logo: string;
  /** Key art banner image used in the hero banner variant. */
  bannerImage?: string;
  /** Tailwind gradient classes for the sidebar header (e.g. "from-yellow-400 to-red-500"). */
  color: string;
  /** Tailwind bg class for the sidebar (e.g. "bg-red-900"). */
  bg: string;
  /** Top-level href for this game's landing page. */
  navHref: string;
  categories: CategoryEntry[];
  externalLinks: ExternalLinkEntry[];
}

/**
 * What a `data/games/*.ts` file declares. `nameKey` and `requiredRoles` are
 * omitted for entries with a manifest — `./index` fills them in from it, so a
 * title cannot be written twice.
 */
export type ToolEntrySource = Omit<ToolEntry, "nameKey" | "requiredRoles"> & {
  nameKey?: string;
};

export interface CategoryEntrySource extends Omit<CategoryEntry, "tools"> {
  tools: ToolEntrySource[];
}

export interface GameEntrySource extends Omit<GameEntry, "categories"> {
  categories: CategoryEntrySource[];
}
