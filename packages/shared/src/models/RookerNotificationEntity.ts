/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerNotificationActorEntity } from './RookerNotificationActorEntity';
import type { RookerNotificationRowKind } from './RookerNotificationRowKind';
export type RookerNotificationEntity = {
    kind: RookerNotificationRowKind;
    postId?: number | null;
    /**
     * Up to three players behind the row, newest first.
     */
    actors: Array<RookerNotificationActorEntity>;
    /**
     * How many players are behind the row (actors lists at most 3).
     */
    actorCount: number;
    /**
     * The notification ids behind the row, unread first, at most 200: send them to POST notifications/read.
     */
    ids: Array<number>;
    /**
     * False when any notification of the row is unread.
     */
    isRead: boolean;
    /**
     * Newest member.
     */
    createdAt?: string | null;
    /**
     * Legacy rows only.
     */
    title?: string | null;
    /**
     * Legacy rows, and the words of a reply or mention.
     */
    body?: string | null;
    /**
     * Legacy rows only.
     */
    link?: string | null;
};

