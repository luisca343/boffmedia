import { IV_TOTAL_MAX } from '../services/wigglypop-valuation.service';

// The stored filter state of a saved search. Same meaning as the fields of the same name on
// ListListingsQueryDto (the feed), so a saved search matches exactly what applying it shows.
export interface SavedSearchCriteria {
  search?: string;
  kind?: string;
  formats?: string[];
  rarities?: string[];
  types?: string[];
  shinyOnly?: boolean;
  legendaryOnly?: boolean;
  perfectOnly?: boolean;
  priceMin?: number;
  priceMax?: number;
}

export interface MatchableListing {
  title: string;
  kind: string;
  format: string;
  price: number;
  mons: Array<{
    species: string;
    rarity: string;
    shiny: boolean;
    legendary: boolean;
    ivs: number[] | null;
    type1: string | null;
    type2: string | null;
  }>;
  items: Array<{ itemName: string }>;
}

const has = (list: string[] | undefined): list is string[] =>
  Array.isArray(list) && list.length > 0;

/**
 * Whether a new listing satisfies a saved search. Mirrors the feed's own SQL
 * (WigglypopListingsRepository.search): the mon-shaped filters (rarity, flags, types) must all
 * hold on ONE contained mon, the search term hits the title or any species / item name, and a
 * listing with no mon never satisfies a mon-shaped filter.
 */
export function matches(
  criteria: SavedSearchCriteria,
  listing: MatchableListing,
): boolean {
  if (criteria.kind && listing.kind !== criteria.kind) return false;
  if (has(criteria.formats) && !criteria.formats.includes(listing.format)) {
    return false;
  }
  if (criteria.priceMin !== undefined && listing.price < criteria.priceMin) {
    return false;
  }
  if (criteria.priceMax !== undefined && listing.price > criteria.priceMax) {
    return false;
  }

  const term = criteria.search?.trim().toLowerCase();
  if (term) {
    const hit =
      listing.title.toLowerCase().includes(term) ||
      listing.mons.some((m) => m.species.toLowerCase().includes(term)) ||
      listing.items.some((i) => i.itemName.toLowerCase().includes(term));
    if (!hit) return false;
  }

  const monFiltered =
    has(criteria.rarities) ||
    has(criteria.types) ||
    criteria.shinyOnly ||
    criteria.legendaryOnly ||
    criteria.perfectOnly;
  if (!monFiltered) return true;

  return listing.mons.some((m) => {
    if (has(criteria.rarities) && !criteria.rarities.includes(m.rarity)) {
      return false;
    }
    if (criteria.shinyOnly && !m.shiny) return false;
    if (criteria.legendaryOnly && !m.legendary) return false;
    if (criteria.perfectOnly) {
      const sum = (m.ivs ?? []).reduce((a, b) => a + (b ?? 0), 0);
      if (sum !== IV_TOTAL_MAX) return false;
    }
    if (has(criteria.types)) {
      const types = criteria.types;
      const ok =
        (m.type1 !== null && types.includes(m.type1)) ||
        (m.type2 !== null && types.includes(m.type2));
      if (!ok) return false;
    }
    return true;
  });
}
