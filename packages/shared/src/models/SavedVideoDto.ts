/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SavedVideoDto = {
    videoId: string;
    kind: SavedVideoDto.kind;
    createdAt: string;
};
export namespace SavedVideoDto {
    export enum kind {
        LATER = 'later',
        LIKED = 'liked',
    }
}

