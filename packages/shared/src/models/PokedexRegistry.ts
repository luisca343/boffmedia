/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PokedexRegistry = {
    /**
     * Registry row ID (what a Rooker trino attaches as a capture)
     */
    id: number;
    /**
     * Pokémon ID
     */
    pokemonId: number;
    /**
     * Form ID
     */
    formId: string;
    /**
     * Palette ID
     */
    paletteId: string;
    /**
     * Date when first seen
     */
    seenAt?: string | null;
    /**
     * Date when caught
     */
    caughtAt?: string | null;
    /**
     * Pokémon name
     */
    pokemonName: string;
};

