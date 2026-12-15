/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PlaceDto } from './PlaceDto';
import type { PollDto } from './PollDto';
import type { RookerInstitution } from './RookerInstitution';
export type CreatePostDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Author UUID
     */
    uuid: string;
    text?: string;
    type?: CreatePostDto.type;
    /**
     * Parent trino id — makes this a reply
     */
    parentId?: number;
    /**
     * A photo from POST posts upload: only paths under /uploads/rooker/ are accepted.
     */
    mediaUrl?: string;
    /**
     * Lugar: where the player stands, read from the game. Counts as the trino’s one attachment.
     */
    place?: PlaceDto;
    /**
     * rotom_pokedex row id
     */
    captureId?: number;
    /**
     * rotom_replays row id
     */
    replayId?: number;
    /**
     * Trino id being quoted (Citar)
     */
    quoteId?: number;
    /**
     * Attach a poll. Counts as the trino’s one attachment (not with mediaUrl, captureId or replayId).
     */
    poll?: PollDto;
    /**
     * Publish as this institution. 403 unless the session holds its role.
     */
    asInstitution?: RookerInstitution;
};
export namespace CreatePostDto {
    export enum type {
        TEXT = 'text',
        MEDIA = 'media',
        CAPTURE = 'capture',
        BATTLE = 'battle',
    }
}

