/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type HistoryEntryDto = {
    provider: HistoryEntryDto.provider;
    itemKind: HistoryEntryDto.itemKind;
    itemId: string;
    positionSec: number | null;
    durationSec: number | null;
    /**
     * Last time the item was watched
     */
    watchedAt: string;
};
export namespace HistoryEntryDto {
    export enum provider {
        YOUTUBE = 'youtube',
        TWITCH = 'twitch',
    }
    export enum itemKind {
        VIDEO = 'video',
        STREAM = 'stream',
        CLIP = 'clip',
    }
}

