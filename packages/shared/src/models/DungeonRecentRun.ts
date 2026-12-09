/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type DungeonRecentRun = {
    /**
     * Stage the party reached
     */
    etapaFinal: number;
    /**
     * Floors cleared
     */
    pisosSuperados: number;
    /**
     * Whether the run was completed
     */
    completada: boolean;
    /**
     * Run duration in milliseconds
     */
    duracionMs: number;
    /**
     * Deaths of this player in the run
     */
    muertes: number;
    /**
     * Whether this player abandoned the run
     */
    abandono: boolean;
    /**
     * Names of everyone in the party, this player included
     */
    party: Array<string>;
    /**
     * Run end timestamp
     */
    fecha: string;
};

