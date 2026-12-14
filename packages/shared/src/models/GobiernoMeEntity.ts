/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { GobiernoMeActionEntity } from './GobiernoMeActionEntity';
export type GobiernoMeEntity = {
    uuid: string | null;
    username: string | null;
    rank: number;
    isAdmin: boolean;
    balance: number;
    /**
     * One entry per rank-table action key
     */
    actions: Record<string, GobiernoMeActionEntity>;
};

