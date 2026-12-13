/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PasaporteRankingRowEntity = {
    /**
     * 1-based position on the season board.
     */
    position: number;
    username: string;
    tierKey: PasaporteRankingRowEntity.tierKey;
    tier: string;
    lp: number;
    wins: number;
    losses: number;
    /**
     * True for the row of the trainer this request is about.
     */
    isTrainer: boolean;
};
export namespace PasaporteRankingRowEntity {
    export enum tierKey {
        BRONCE = 'bronce',
        PLATA = 'plata',
        ORO = 'oro',
        PLATINO = 'platino',
        DIAMANTE = 'diamante',
        MAESTRO = 'maestro',
    }
}

