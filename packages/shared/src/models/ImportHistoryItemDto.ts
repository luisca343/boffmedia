/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ImportHistoryItemDto = {
    provider: ImportHistoryItemDto.provider;
    itemKind: ImportHistoryItemDto.itemKind;
    itemId: string;
    watchedAt: string;
    positionSec?: number;
    durationSec?: number;
};
export namespace ImportHistoryItemDto {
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

