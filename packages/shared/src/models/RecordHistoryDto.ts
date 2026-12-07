/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type RecordHistoryDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    provider: RecordHistoryDto.provider;
    itemKind: RecordHistoryDto.itemKind;
    itemId: string;
    /**
     * Whole seconds
     */
    positionSec?: number;
    durationSec?: number;
};
export namespace RecordHistoryDto {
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

