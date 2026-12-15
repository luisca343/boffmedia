import { typesFor } from './species-types.util';
import type { Pokemon } from '../../pokemon/interfaces/pokemon.interface';

const pokemon = {
  dex: 6,
  name: 'Charizard',
  defaultForms: [],
  generation: 1,
  isCustom: false,
  forms: [
    { index: 0, name: 'Normal', types: ['fire', 'flying'] },
    { index: 1, name: 'Mega-X', types: ['Fire', 'dragon'] },
    { index: 2, name: 'Solo', types: ['water', ''] },
  ],
} as unknown as Pokemon;

describe('typesFor', () => {
  it('uses the first form when no form is given', () => {
    expect(typesFor(pokemon)).toEqual({ type1: 'fire', type2: 'flying' });
  });

  it('matches the form by name, case-insensitively, lowercasing the types', () => {
    expect(typesFor(pokemon, 'mega-x')).toEqual({
      type1: 'fire',
      type2: 'dragon',
    });
  });

  it('falls back to the first form when the form is unknown', () => {
    expect(typesFor(pokemon, 'Gigantamax')).toEqual({
      type1: 'fire',
      type2: 'flying',
    });
  });

  it('turns an empty second type into null', () => {
    expect(typesFor(pokemon, 'Solo')).toEqual({ type1: 'water', type2: null });
  });

  it('returns nulls for an unknown species or one without forms', () => {
    expect(typesFor(undefined, 'x')).toEqual({ type1: null, type2: null });
    expect(typesFor({ ...pokemon, forms: [] } as Pokemon)).toEqual({
      type1: null,
      type2: null,
    });
  });
});
