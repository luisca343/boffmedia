/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerPostAuthorEntity } from './RookerPostAuthorEntity';
import type { RookerPostBattleEntity } from './RookerPostBattleEntity';
import type { RookerPostCaptureEntity } from './RookerPostCaptureEntity';
import type { RookerPostCountsEntity } from './RookerPostCountsEntity';
import type { RookerPostPlaceEntity } from './RookerPostPlaceEntity';
import type { RookerPostPollEntity } from './RookerPostPollEntity';
import type { RookerPostQuoteEntity } from './RookerPostQuoteEntity';
import type { RookerPostViewerStateEntity } from './RookerPostViewerStateEntity';
export type RookerPostEntity = {
    id: number;
    author: RookerPostAuthorEntity;
    text?: string | null;
    type: RookerPostEntity.type;
    createdAt?: string | null;
    pinned: boolean;
    parentId?: number | null;
    counts: RookerPostCountsEntity;
    /**
     * Always present. Defaults (reaction:null, retrino:false, bookmark:false) when no viewer uuid was passed.
     */
    me: RookerPostViewerStateEntity;
    capture?: RookerPostCaptureEntity | null;
    battle?: RookerPostBattleEntity | null;
    mediaUrl?: string | null;
    place?: RookerPostPlaceEntity | null;
    quote?: RookerPostQuoteEntity | null;
    poll?: RookerPostPollEntity | null;
    /**
     * Handle of the followee whose retrino surfaced this post in the "siguiendo" feed; null otherwise.
     */
    retrinoBy?: string | null;
};
export namespace RookerPostEntity {
    export enum type {
        TEXT = 'text',
        MEDIA = 'media',
        CAPTURE = 'capture',
        BATTLE = 'battle',
    }
}

