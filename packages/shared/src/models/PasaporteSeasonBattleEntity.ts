/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PasaporteSeasonBattleEntity = {
    replayId: number;
    win: boolean;
    /**
     * The other side of the battle; null when unknown.
     */
    opponent: string | null;
    createdAt: string | null;
    /**
     * LP change of this battle. Exact difference: near the 0 floor a win can be less than +20.
     */
    delta: number;
    /**
     * Cumulative derived LP right after this battle.
     */
    lpAfter: number;
};

