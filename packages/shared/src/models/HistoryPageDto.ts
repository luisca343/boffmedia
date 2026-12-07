/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { HistoryEntryDto } from './HistoryEntryDto';
export type HistoryPageDto = {
    items: Array<HistoryEntryDto>;
    page: number;
    limit: number;
    hasMore: boolean;
    /**
     * The caller paused history recording
     */
    paused: boolean;
};

