/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RankedVideoDto } from './RankedVideoDto';
export type WeeklyRankingDto = {
    /**
     * Most watched first. Empty below the privacy threshold: render no rail
     */
    items: Array<RankedVideoDto>;
    windowDays: number;
};

