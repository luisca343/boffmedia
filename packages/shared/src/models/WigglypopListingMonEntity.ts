/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type WigglypopListingMonEntity = {
    id: number;
    pokemonKey: string;
    /**
     * PC box the mon sat in when listed
     */
    sourceBox: number;
    sourceIndex: number;
    dex: number;
    species: string;
    form?: string | null;
    palette?: string | null;
    name?: string | null;
    level: number;
    nature?: string | null;
    ability?: string | null;
    gender?: string | null;
    heldItem?: string | null;
    ball?: string | null;
    ot?: string | null;
    caughtIn?: string | null;
    ivs: Array<number> | null;
    evs: Array<number> | null;
    stats: Array<number> | null;
    moves: Array<string> | null;
    rarity: string;
    legendary: boolean;
    shiny: boolean;
    /**
     * Deterministic valuation at listing time
     */
    value: number;
    /**
     * Species type keys (lowercase English). null on mons listed before the backfill; the web then falls back to its own species table.
     */
    type1?: string | null;
    type2?: string | null;
};

