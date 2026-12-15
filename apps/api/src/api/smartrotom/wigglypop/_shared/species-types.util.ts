import type { Pokemon } from '../../pokemon/interfaces/pokemon.interface';

export interface SpeciesTypes {
  type1: string | null;
  type2: string | null;
}

const NONE: SpeciesTypes = { type1: null, type2: null };

// The two type keys of a species as the datapack stores them (lowercase English: 'dragon',
// 'fire'). The form is matched by name, case-insensitively; with no form, or one the species
// does not have, the first form wins. An empty type string means "no second type" and becomes
// NULL, which is what the listing_mons columns hold. Pure: no Nest, no IO.
export function typesFor(
  pokemon: Pokemon | undefined,
  form?: string | null,
): SpeciesTypes {
  if (!pokemon?.forms?.length) return NONE;
  const wanted = form?.trim().toLowerCase();
  const match = wanted
    ? pokemon.forms.find((f) => f.name?.trim().toLowerCase() === wanted)
    : undefined;
  const types = (match ?? pokemon.forms[0]).types ?? [];
  const clean = (t: string | undefined): string | null => {
    const v = t?.trim().toLowerCase();
    return v ? v : null;
  };
  return { type1: clean(types[0]), type2: clean(types[1]) };
}
