/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type BiomeSpawnEntry = {
    /**
     * Pokédex number
     */
    dex: number;
    /**
     * Species name
     */
    species: string;
    /**
     * Form name
     */
    form: string;
    /**
     * Spawn rarity
     */
    rarity: number;
    /**
     * Spawn percentage
     */
    percentage: number;
    /**
     * Time slots of the merged spawn rules; absent = any time
     */
    times?: Array<string>;
};

