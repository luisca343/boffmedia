/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type GobiernoCensoEntity = {
    uuid: string;
    username: string;
    /**
     * sancionado = active buscado · observado = pending multa · bueno = neither
     */
    standing?: GobiernoCensoEntity.standing;
    /**
     * Number of parcelas owned (from the Teras region catalog)
     */
    parcelas: number;
    /**
     * Distinct towns where this player owns a parcela
     */
    towns: Array<string>;
    /**
     * Count of pending multas (omitted below rank 1)
     */
    multasPendientes?: number;
    /**
     * Has an active buscado notice
     */
    buscado: boolean;
    /**
     * Seen in game within the last 5 minutes
     */
    online: boolean;
};
export namespace GobiernoCensoEntity {
    /**
     * sancionado = active buscado · observado = pending multa · bueno = neither
     */
    export enum standing {
        BUENO = 'bueno',
        OBSERVADO = 'observado',
        SANCIONADO = 'sancionado',
    }
}

