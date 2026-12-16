/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SavedSearchCriteriaDto = {
    /**
     * Free-text match on title / species
     */
    search?: string;
    kind?: SavedSearchCriteriaDto.kind;
    rarities?: Array<'comun' | 'raro' | 'epico' | 'legendario'>;
    /**
     * Pokémon types. A mon matches when its type1 OR type2 is in the list; items never match. Listed mons that predate the species-types backfill have no type and never match.
     */
    types?: Array<'normal' | 'fire' | 'water' | 'electric' | 'grass' | 'ice' | 'fighting' | 'poison' | 'ground' | 'flying' | 'psychic' | 'bug' | 'rock' | 'ghost' | 'dragon' | 'dark' | 'steel' | 'fairy'>;
    shinyOnly?: boolean;
    legendaryOnly?: boolean;
    /**
     * Only 6IV mons (sum of IVs === 186)
     */
    perfectOnly?: boolean;
    priceMax?: number;
    /**
     * Lower price bound. Must not exceed priceMax (400 otherwise).
     */
    priceMin?: number;
    formats?: Array<'fixed' | 'auction' | 'offer' | 'trade'>;
};
export namespace SavedSearchCriteriaDto {
    export enum kind {
        MON = 'mon',
        ITEM = 'item',
        ITEMS = 'items',
        BUNDLE = 'bundle',
    }
}

