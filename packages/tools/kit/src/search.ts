/**
 * The one catalogue matcher, shared by the web hub and the desktop Tools
 * section. Pure: it takes RESOLVED strings, never message keys or translators,
 * so a host searches what the player can read on screen and the two hosts
 * cannot drift apart.
 *
 * A card carries a pre-normalised haystack (built by {@link buildSearchText}
 * from title, description, game name / short name / slug, route slug and the
 * manifest's `keywords`). Matching is a substring test per word.
 */

/** Lower-case and strip diacritics: "Daño" -> "dano", "Pokémon" -> "pokemon". */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export interface SearchFields {
  title: string;
  desc: string;
  gameName: string;
  gameShort: string;
  gameSlug: string;
  /** Route path; its segments contribute words ("seeds", "damage calculator"). */
  href: string;
  keywords?: readonly string[];
}

/** The haystack for one card. `href` contributes its path segments. */
export function buildSearchText({
  title,
  desc,
  gameName,
  gameShort,
  gameSlug,
  href,
  keywords = [],
}: SearchFields): string {
  const routeWords = href.split("/").filter(Boolean).join(" ").replace(/-/g, " ");
  return normalizeSearch(
    [title, desc, gameName, gameShort, gameSlug, routeWords, ...keywords].join(" "),
  );
}

/** Every whitespace-separated word of `query` must appear in the card. Empty query matches nothing. */
export function matchTool(tool: { search?: string }, query: string): boolean {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const haystack = tool.search ?? "";
  return words.every((word) => haystack.includes(word));
}

export function filterTools<T extends { search?: string }>(tools: readonly T[], query: string): T[] {
  return tools.filter((tool) => matchTool(tool, query));
}
